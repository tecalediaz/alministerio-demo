"use server";

import { demoScreenshotExtraction } from "@/lib/demo/ai";
import { isDemoMode } from "@/lib/demo/mode";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { getDb } from "@/db";
import { messageCaseEvents, messageCases, messageCaseScreenshots, socialAccountDocs, users } from "@/db/schema";
import { hasPermission } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { parseStructuredDoc } from "@/lib/social-account-doc/schema";
import { parseCreateMessageForm } from "@/lib/messages/input";
import { canMoveMessageStatus, MESSAGE_STATUSES, nextStatusForReply, type MessageStatus } from "@/lib/messages/workflow";
import { commitReplyText, correctMessageSpelling, prepareInstitutionalReply } from "@/lib/messages/spelling";
import { buildChatScreenshotRequest, SCREENSHOT_TIMEOUT_MS, parseChatScreenshot } from "@/lib/messages/screenshot";
import { canDeleteMessages } from "@/lib/messages/access";
import type { BoardRow } from "@/lib/messages/board-row";
import { recentSentCutoff, startOfMessageDay } from "@/lib/messages/case-state";
import { listOlderSentMessageCases, messageBoardFingerprint } from "@/lib/messages/data";

function asMessageStatus(value: string): MessageStatus | null {
  return (MESSAGE_STATUSES as readonly string[]).includes(value) ? (value as MessageStatus) : null;
}

async function messageSession() {
  const session = await getSession();
  return session && hasPermission(session, "route.messages") ? session : null;
}

async function screenshotFromForm(form: FormData): Promise<{ base64: string } | { error: string } | null> {
  const value = form.get("screenshot");
  if (!(value instanceof File) || value.size === 0) return null;
  if (!["image/png", "image/jpeg", "image/webp"].includes(value.type) || value.size > 4 * 1024 * 1024) {
    return { error: "Usá una captura JPG, PNG o WebP de hasta 4 MB." };
  }
  try {
    const buffer = await sharp(Buffer.from(await value.arrayBuffer()), { failOn: "error", limitInputPixels: 40_000_000 })
      .rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 }).toBuffer();
    if (buffer.byteLength > 3 * 1024 * 1024) return { error: "La captura es demasiado grande. Recortala e intentá otra vez." };
    return { base64: buffer.toString("base64") };
  } catch {
    return { error: "No pudimos leer esa imagen." };
  }
}

export async function createMessageAction(form: FormData): Promise<{ ok: true; id: string } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  const parsed = parseCreateMessageForm(form);
  if (!parsed.ok) return { error: parsed.error };
  const screenshot = await screenshotFromForm(form);
  if (screenshot && "error" in screenshot) return { error: screenshot.error };
  const db = getDb();
  const [account] = await db.select({ id: socialAccountDocs.id, name: socialAccountDocs.name, slug: socialAccountDocs.slug, structuredDoc: socialAccountDocs.structuredDoc }).from(socialAccountDocs)
    .where(eq(socialAccountDocs.id, parsed.value.accountId)).limit(1);
  if (!account) return { error: "La cuenta seleccionada ya no existe." };
  const networks = parseStructuredDoc(account.structuredDoc)?.socialNetworks ?? [];
  if (!networks.some((network) => network.platform === parsed.value.platform)) return { error: "Esa red no está vinculada a la cuenta." };
  const corrected = await correctMessageSpelling(parsed.value.originalMessage, account.name);
  let createdId: string | null = null;
  try {
    const [created] = await db.insert(messageCases).values({
      ...parsed.value,
      originalMessage: corrected.message,
      areaSlug: account.slug,
      createdByUserId: session.sub,
    }).returning({ id: messageCases.id });
    if (!created) throw new Error("missing inserted case");
    createdId = created.id;
    if (screenshot && "base64" in screenshot) {
      await db.insert(messageCaseScreenshots).values({ caseId: created.id, imageBase64: screenshot.base64 });
    }
    await db.insert(messageCaseEvents).values({ caseId: created.id, actorUserId: session.sub, eventType: "created" });
    revalidatePath("/mensajes");
    return { ok: true, id: created.id };
  } catch {
    if (createdId) await db.delete(messageCases).where(eq(messageCases.id, createdId)).catch(() => undefined);
    return { error: "No pudimos guardar la consulta." };
  }
}

async function messageAccountExists(slug: string): Promise<boolean> {
  const [account] = await getDb().select({ id: socialAccountDocs.id }).from(socialAccountDocs)
    .where(eq(socialAccountDocs.slug, slug)).limit(1);
  return Boolean(account);
}

export async function markMessagesSentAction(ids: string[], areaSlug: string): Promise<{ ok: true } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  if (!ids.length || ids.length > 200 || new Set(ids).size !== ids.length || ids.some((id) => !/^[0-9a-f-]{36}$/i.test(id))) return { error: "Selección inválida." };
  if (!await messageAccountExists(areaSlug)) return { error: "Cuenta inválida." };
  const db = getDb();
  const rows = await db.select({ id: messageCases.id, status: messageCases.status, areaSlug: messageCases.areaSlug })
    .from(messageCases).where(inArray(messageCases.id, ids));
  if (rows.length !== ids.length || rows.some((row) => row.status !== "new" || row.areaSlug !== areaSlug)) return { error: "La selección cambió. Actualizá la bandeja." };
  const updated = await db.update(messageCases).set({ status: "sent_to_area", updatedAt: new Date() })
    .where(and(inArray(messageCases.id, ids), eq(messageCases.status, "new"), eq(messageCases.areaSlug, areaSlug)))
    .returning({ id: messageCases.id });
  if (updated.length !== ids.length) return { error: "Algunos casos cambiaron. Actualizá la bandeja." };
  await db.insert(messageCaseEvents).values(updated.map((row) => ({ caseId: row.id, actorUserId: session.sub, eventType: "sent_to_area" })));
  revalidatePath("/mensajes");
  for (const row of updated) revalidatePath(`/mensajes/${row.id}`);
  return { ok: true };
}

/** Edición desde la lista: la cuenta queda fija y la red debe existir en esa cuenta. */
export async function editMessageAction(input: { id: string; accountId: string; platform: string; socialUsername: string; originalMessage: string }): Promise<{ ok: true } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  if (!/^[0-9a-f-]{36}$/i.test(input.id)) return { error: "Mensaje inválido." };
  const form = new FormData();
  form.set("accountId", input.accountId);
  form.set("platform", input.platform);
  form.set("socialUsername", input.socialUsername);
  form.set("originalMessage", input.originalMessage);
  const parsed = parseCreateMessageForm(form);
  if (!parsed.ok) return { error: parsed.error };
  const db = getDb();
  const [row] = await db.select({ accountId: messageCases.accountId, metaConversationId: messageCases.metaConversationId }).from(messageCases).where(eq(messageCases.id, input.id)).limit(1);
  if (row?.metaConversationId) return { error: "Las consultas que llegan de Instagram o Facebook no se editan." };
  if (!row || row.accountId !== parsed.value.accountId) return { error: "La cuenta del mensaje cambió. Actualizá la página." };
  const [account] = await db.select({ name: socialAccountDocs.name, structuredDoc: socialAccountDocs.structuredDoc }).from(socialAccountDocs).where(eq(socialAccountDocs.id, row.accountId)).limit(1);
  const networks = parseStructuredDoc(account?.structuredDoc)?.socialNetworks ?? [];
  if (!networks.some((network) => network.platform === parsed.value.platform)) return { error: "Esa red no está vinculada a la cuenta." };
  const corrected = await correctMessageSpelling(parsed.value.originalMessage, account?.name);
  await db.update(messageCases).set({
    platform: parsed.value.platform,
    socialUsername: parsed.value.socialUsername,
    originalMessage: corrected.message,
    whatsappText: null,
    updatedAt: new Date(),
  }).where(and(eq(messageCases.id, input.id), eq(messageCases.accountId, row.accountId)));
  await db.insert(messageCaseEvents).values({ caseId: input.id, actorUserId: session.sub, eventType: "message_edited" });
  revalidatePath("/mensajes"); revalidatePath(`/mensajes/${input.id}`);
  return { ok: true };
}

const CASE_CHANGED = "El caso cambió mientras lo editabas. Actualizá la página y revisalo.";

export async function saveInlineMessageReplyAction(input: { id: string; replyText: string }): Promise<{ ok: true; replyText: string | null; spellingNotice?: string } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  const draft = input.replyText.trim();
  if (!draft && !canDeleteMessages(session)) return { error: "Solo Administración puede eliminar respuestas." };
  if (!/^[0-9a-f-]{36}$/i.test(input.id) || draft.length > 10000) return { error: "Respuesta inválida." };
  const db = getDb();
  const [row] = await db.select({ status: messageCases.status }).from(messageCases).where(eq(messageCases.id, input.id)).limit(1);
  if (!row) return { error: "Mensaje no encontrado." };
  const current = asMessageStatus(row.status);
  if (!current) return { error: CASE_CHANGED };
  let changed = true;
  const saved = await commitReplyText(draft, async (replyText) => {
    // El estado esperado va en el WHERE: si en el medio se envió por Meta, no se pisa ni se reabre.
    const updated = await db.update(messageCases).set({ replyText, status: nextStatusForReply(current, replyText), updatedAt: new Date() })
      .where(and(eq(messageCases.id, input.id), eq(messageCases.status, current))).returning({ id: messageCases.id });
    if (!updated.length) { changed = false; return; }
    await db.insert(messageCaseEvents).values({ caseId: input.id, actorUserId: session.sub, eventType: replyText ? "reply_updated" : "reply_cleared" });
  });
  if (!changed) return { error: CASE_CHANGED };
  revalidatePath("/mensajes"); revalidatePath(`/mensajes/${input.id}`);
  return { ok: true, replyText: saved.replyText, spellingNotice: saved.spellingNotice };
}

/** Solo la revisión con IA. No escribe la respuesta. */
export async function prepareInlineMessageReplyAction(input: { id: string; replyText: string }): Promise<{ ok: true; replyText: string; spellingNotice?: string } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  const draft = input.replyText.trim();
  if (!/^[0-9a-f-]{36}$/i.test(input.id) || !draft || draft.length > 10000) return { error: "Escribí una respuesta válida." };
  const [row] = await getDb().select({ id: messageCases.id }).from(messageCases).where(eq(messageCases.id, input.id)).limit(1);
  if (!row) return { error: "Mensaje no encontrado." };
  const prepared = await prepareInstitutionalReply(draft);
  return { ok: true, replyText: prepared.replyText.trim() || draft, spellingNotice: prepared.spellingNotice };
}

/** Solo la escritura. El texto ya viene revisado. */
export async function storeInlineMessageReplyAction(input: { id: string; replyText: string }): Promise<{ ok: true; replyText: string | null } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  const replyText = input.replyText.trim();
  if (!replyText && !canDeleteMessages(session)) return { error: "Solo Administración puede eliminar respuestas." };
  if (!/^[0-9a-f-]{36}$/i.test(input.id) || replyText.length > 10000) return { error: "Respuesta inválida." };
  const db = getDb();
  const [row] = await db.select({ status: messageCases.status }).from(messageCases).where(eq(messageCases.id, input.id)).limit(1);
  if (!row) return { error: "Mensaje no encontrado." };
  const current = asMessageStatus(row.status);
  if (!current) return { error: CASE_CHANGED };
  // Un caso enviado sigue enviado; el estado esperado en el WHERE evita pisar un envío que terminó en el medio.
  const updated = await db.update(messageCases).set({ replyText: replyText || null, status: nextStatusForReply(current, replyText), updatedAt: new Date() })
    .where(and(eq(messageCases.id, input.id), eq(messageCases.status, current))).returning({ id: messageCases.id });
  if (!updated.length) return { error: CASE_CHANGED };
  await db.insert(messageCaseEvents).values({ caseId: input.id, actorUserId: session.sub, eventType: replyText ? "reply_updated" : "reply_cleared" });
  revalidatePath("/mensajes"); revalidatePath(`/mensajes/${input.id}`);
  return { ok: true, replyText: replyText || null };
}

export async function deleteMessageAction(id: string): Promise<{ ok: true } | { error: string }> {
  const session = await messageSession();
  if (!canDeleteMessages(session)) return { error: "Solo Administración puede eliminar consultas." };
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Mensaje inválido." };
  const db = getDb();
  // Las de Meta se borran con su conversación, que deja registro del borrado.
  const deleted = await db.delete(messageCases).where(and(eq(messageCases.id, id), isNull(messageCases.metaConversationId))).returning({ id: messageCases.id });
  if (!deleted.length) {
    const [meta] = await db.select({ id: messageCases.id }).from(messageCases).where(eq(messageCases.id, id)).limit(1);
    if (meta) return { error: "Las consultas de Instagram o Facebook se borran desde Ver conversación > Borrar conversación." };
    return { error: "El mensaje ya no existe. Actualizá la página." };
  }
  revalidatePath("/mensajes"); revalidatePath(`/mensajes/${id}`);
  return { ok: true };
}

export async function markMessageRespondedAction(id: string): Promise<{ ok: true } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Caso inválido." };
  const db = getDb();
  const [row] = await db.select({ status: messageCases.status, replyText: messageCases.replyText }).from(messageCases).where(eq(messageCases.id, id)).limit(1);
  if (!row || !canMoveMessageStatus(row.status as MessageStatus, "responded", row.replyText ?? "")) return { error: "Primero prepará una respuesta." };
  const updated = await db.update(messageCases).set({ status: "responded", updatedAt: new Date() })
    .where(and(eq(messageCases.id, id), eq(messageCases.status, "ready_to_reply"))).returning({ id: messageCases.id });
  if (!updated.length) return { error: "El caso cambió de estado. Actualizá la página." };
  await db.insert(messageCaseEvents).values({ caseId: id, actorUserId: session.sub, eventType: "responded" });
  revalidatePath("/mensajes"); revalidatePath(`/mensajes/${id}`);
  return { ok: true };
}

export async function assignMessageAction(id: string, userId: string | null): Promise<{ ok: true } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  if (!/^[0-9a-f-]{36}$/i.test(id) || (userId && !/^[0-9a-f-]{36}$/i.test(userId))) return { error: "Datos inválidos." };
  const db = getDb();
  if (userId) {
    const [person] = await db.select({ role: users.appRole, status: users.registrationStatus }).from(users).where(eq(users.id, userId)).limit(1);
    if (!person || person.status !== "approved" || !["redes_sistemas", "admin"].includes(person.role)) return { error: "Esa persona no tiene acceso a Mensajes." };
  }
  const changed = await db.update(messageCases).set({ assignedToUserId: userId, updatedAt: new Date() }).where(eq(messageCases.id, id)).returning({ id: messageCases.id });
  if (!changed.length) return { error: "Caso no encontrado." };
  await db.insert(messageCaseEvents).values({ caseId: id, actorUserId: session.sub, eventType: "assigned", detail: userId ?? "Sin asignar" });
  revalidatePath("/mensajes"); revalidatePath(`/mensajes/${id}`);
  return { ok: true };
}

/** La imagen solo se envía a DeepSeek cuando la persona pulsa «Leer captura con IA». */
export async function extractMessageScreenshotAction(form: FormData): Promise<{ ok: true; message: string; username: string; platform: string | null } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  const screenshot = await screenshotFromForm(form);
  if (!screenshot || "error" in screenshot) return { error: screenshot?.error ?? "Elegí una captura." };
  if (isDemoMode()) return demoScreenshotExtraction();
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  if (!key) return { error: "La lectura con IA no está configurada. Podés cargar el mensaje a mano." };
  const startedAt = Date.now();
  try {
    const accountId = form.get("accountId");
    let areaName: string | null = null;
    if (typeof accountId === "string" && /^[0-9a-f-]{36}$/i.test(accountId)) {
      const [account] = await getDb().select({ name: socialAccountDocs.name }).from(socialAccountDocs).where(eq(socialAccountDocs.id, accountId)).limit(1);
      areaName = account?.name ?? null;
    }
    const response = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(buildChatScreenshotRequest(screenshot.base64, areaName)),
      cache: "no-store",
      signal: AbortSignal.timeout(SCREENSHOT_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error("message screenshot AI HTTP", { status: response.status, elapsedMs: Date.now() - startedAt });
      if (response.status === 401 || response.status === 403) return { error: "La IA no está autorizada para leer capturas. Administración debe revisar su configuración. Podés completar la consulta a mano." };
      if (response.status === 429) return { error: "La IA está recibiendo demasiadas solicitudes. Esperá un momento y volvé a intentar." };
      return { error: "El servicio de IA no pudo procesar la captura. Intentá nuevamente en unos minutos o completá la consulta a mano." };
    }
    const data = await response.json() as { choices?: { message?: { content?: string | null } }[] };
    const parsed = parseChatScreenshot(data.choices?.[0]?.message?.content ?? "");
    if ("error" in parsed) return parsed;
    return { ok: true, ...parsed };
  } catch (error) {
    console.error("message screenshot AI failed", { error: error instanceof Error ? error.name : "unknown", elapsedMs: Date.now() - startedAt });
    if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)) return { error: "El servicio de IA no terminó de procesar la captura a tiempo. Esto puede pasar por demoras del servicio, incluso con imágenes pequeñas. Intentá nuevamente en unos minutos o completá la consulta a mano. Tus datos se conservaron." };
    return { error: "No pudimos conectar con la IA. Revisá tu conexión y volvé a intentar. También podés completar la consulta a mano." };
  }
}

/** Huella de la bandeja para el refresco automático: si no cambió, el navegador no recarga nada. */
export async function messagesFingerprintAction(): Promise<{ ok: true; fingerprint: string } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  try {
    return { ok: true, fingerprint: await messageBoardFingerprint() };
  } catch {
    return { error: "No pudimos revisar si hay mensajes nuevos." };
  }
}

/**
 * Enviadas anteriores a las que trae la bandeja (más de 30 días sin cambios), con los mismos filtros de la pantalla.
 * Se piden de a 50; `beforeCaseNumber` es el último número ya cargado.
 */
export async function listOlderSentMessagesAction(input: {
  accountId?: string | null;
  query?: string;
  from?: string;
  to?: string;
  beforeCaseNumber?: number | null;
}): Promise<{ ok: true; rows: BoardRow[]; hasMore: boolean } | { error: string }> {
  const session = await messageSession();
  if (!session) return { error: "Sin permiso." };
  const accountId = input?.accountId ?? undefined;
  if (accountId !== undefined && (typeof accountId !== "string" || !/^[0-9a-f-]{36}$/i.test(accountId))) return { error: "Área inválida." };
  const query = typeof input?.query === "string" ? input.query.trim().slice(0, 100) : "";
  const from = input?.from ? startOfMessageDay(input.from) : null;
  const toStart = input?.to ? startOfMessageDay(input.to) : null;
  if ((input?.from && !from) || (input?.to && !toStart)) return { error: "Revisá las fechas." };
  const before = input?.beforeCaseNumber;
  if (before !== undefined && before !== null && (!Number.isInteger(before) || before < 1)) return { error: "Datos inválidos." };
  try {
    const result = await listOlderSentMessageCases({
      sentBefore: recentSentCutoff(new Date()),
      accountId,
      query: query || undefined,
      from: from ?? undefined,
      to: toStart ? new Date(toStart.getTime() + 86_400_000) : undefined,
      beforeCaseNumber: before ?? undefined,
    });
    return { ok: true, ...result };
  } catch {
    return { error: "No pudimos traer las enviadas anteriores. Probá de nuevo." };
  }
}
