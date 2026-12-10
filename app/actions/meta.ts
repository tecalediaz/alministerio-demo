"use server";

import { isDemoMode } from "@/lib/demo/mode";
import { revalidatePath } from "next/cache";
import { hasPermission } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { echoOfUncertainSend, instagramSendBlock, sendFailureNotice } from "@/lib/meta/cases";
import { listSystemUserPages, sendInstagramMessage, subscribePageToMessages, unsubscribePageFromMessages } from "@/lib/meta/graph";
import { matchPageToAccount, type AccountForMatch } from "@/lib/meta/match";
import {
  acquireSendLock,
  deleteMetaConversation,
  getCaseForSend,
  getMetaPageEncryptedToken,
  getMetaThread,
  listMetaPagesForAdmin,
  listUnattributedOutboundSince,
  recordSendFailure,
  recordSentReply,
  releaseSendLock,
  setMetaPageAccount,
  upsertMetaPages,
} from "@/lib/meta/store";
import { decryptSecret, encryptSecret, tokenKeyFromEnv } from "@/lib/meta/token-crypto";
import { canDeleteMessages } from "@/lib/messages/access";
import { listMessageAccounts } from "@/lib/messages/data";
import { MESSAGE_STATUSES, type MessageStatus } from "@/lib/messages/workflow";
import { parseStructuredDoc } from "@/lib/social-account-doc/schema";

// El token del usuario del sistema no se guarda, no se registra y no sale en ninguna respuesta.
// El token de Página solo se descifra para enviar; nunca sale en una respuesta ni en un log.

const PAGE_ID = /^\d{5,30}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function metaConnectSession() {
  const session = await getSession();
  return session && hasPermission(session, "meta.connect") ? session : null;
}

async function messagesSession() {
  const session = await getSession();
  return session && hasPermission(session, "route.messages") ? session : null;
}

function asMessageStatus(value: string): MessageStatus | null {
  return (MESSAGE_STATUSES as readonly string[]).includes(value) ? (value as MessageStatus) : null;
}

function errorName(err: unknown): string {
  return err instanceof Error ? err.name : "desconocido";
}

/** Por si Meta repitiera el token en un mensaje de error. */
function withoutSecret(text: string, secret: string): string {
  return secret ? text.split(secret).join("[token]") : text;
}

/** Solo plataforma, usuario y enlace de cada red: nunca la contraseña ni el resto de la ficha. */
async function accountsForMatch(): Promise<AccountForMatch[]> {
  const rows = await listMessageAccounts();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    networks: (parseStructuredDoc(row.structuredDoc)?.socialNetworks ?? []).map((network) => ({
      platform: network.platform,
      username: network.username,
      profileUrl: network.profileUrl,
    })),
  }));
}

export async function connectMetaPagesAction(
  form: FormData,
): Promise<{ ok: true; connected: number; unmatched: number; subscribeErrors: string[]; instagramWarnings: string[] } | { error: string }> {
  const session = await metaConnectSession();
  if (!session) return { error: "Sin permiso." };
  if (isDemoMode()) return { error: "La demo no se conecta con Meta. En el panel real acá se vinculan las Páginas de Facebook e Instagram." };
  const raw = form.get("token");
  const token = typeof raw === "string" ? raw.trim() : "";
  if (token.length < 20 || token.length > 2000) return { error: "Pegá el token del usuario del sistema." };
  // Falta la clave o no tiene el formato: se avisa antes de llamar a Meta.
  let tokenKey: string;
  try {
    tokenKey = tokenKeyFromEnv();
  } catch {
    return { error: "Falta configurar META_TOKEN_KEY en Vercel." };
  }
  try {
    encryptSecret("", tokenKey);
  } catch {
    return { error: "META_TOKEN_KEY no es base64 de 32 bytes. Revisá la variable en Vercel." };
  }

  const listed = await listSystemUserPages(fetch, token);
  if (!listed.ok) {
    const message = withoutSecret(listed.message, token);
    // Sin código no hubo rechazo: Meta no respondió o respondió algo ilegible, y el mensaje ya lo explica.
    return { error: listed.code === null ? message : `Meta rechazó el token (código ${listed.code}): ${message}` };
  }
  const pages = listed.data;

  let unmatched: number;
  const associated = new Set<string>();
  try {
    const accounts = await accountsForMatch();
    await upsertMetaPages(
      pages.map((page) => ({ ...page, matchedAccountId: matchPageToAccount(page, accounts) })),
      session.sub,
    );
    // Una Página que ya tenía cuenta la conserva aunque no se haya podido asociar sola.
    const connectedIds = new Set(pages.map((page) => page.pageId));
    const saved = await listMetaPagesForAdmin();
    for (const page of saved) if (connectedIds.has(page.pageId) && page.accountId !== null) associated.add(page.pageId);
    unmatched = saved.filter((page) => connectedIds.has(page.pageId) && page.accountId === null).length;
  } catch (err) {
    console.error("meta-conexion", { error: errorName(err) });
    return { error: "No pudimos guardar las Páginas. Intentá de nuevo." };
  }

  // Solo reciben avisos las Páginas con cuenta: un mensaje de una Página sin cuenta no tendría dónde guardarse
  // y Meta no lo reenvía. Se queda en la bandeja de Meta hasta asociarla (al asociarla se suscribe).
  const subscribeErrors: string[] = [];
  for (const page of pages) {
    if (associated.has(page.pageId)) {
      const subscribed = await subscribePageToMessages(fetch, page.pageId, page.pageToken);
      if (!subscribed.ok) subscribeErrors.push(`${page.name}: ${withoutSecret(withoutSecret(subscribed.message, page.pageToken), token)}`);
    } else {
      const unsubscribed = await unsubscribePageFromMessages(fetch, page.pageId, page.pageToken);
      if (!unsubscribed.ok) console.error("meta-conexion", { paso: "baja-suscripcion", code: unsubscribed.code });
    }
  }

  const instagramWarnings = pages
    .filter((page) => page.igLookupFailed)
    .map((page) => `No se pudo leer el Instagram de ${page.name}; se conservó el anterior. Volvé a conectar más tarde.`);

  revalidatePath("/mensajes/conexion");
  return { ok: true, connected: pages.length, unmatched, subscribeErrors, instagramWarnings };
}

/**
 * Asocia la Página a una cuenta y la suscribe a los mensajes; sin cuenta, la da de baja.
 * Si la asociación se guardó pero Meta no respondió, se avisa con `warning`.
 */
export async function setMetaPageAccountAction(input: {
  pageId: string;
  accountId: string | null;
}): Promise<{ ok: true; warning?: string } | { error: string }> {
  const session = await metaConnectSession();
  if (!session) return { error: "Sin permiso." };
  const pageId = typeof input?.pageId === "string" ? input.pageId : "";
  const accountId = input?.accountId ?? null;
  if (!PAGE_ID.test(pageId)) return { error: "La Página no es válida." };
  if (accountId !== null && (typeof accountId !== "string" || !UUID.test(accountId))) return { error: "La cuenta no es válida." };
  let saved: boolean;
  try {
    saved = await setMetaPageAccount(pageId, accountId);
  } catch (err) {
    console.error("meta-conexion", { error: errorName(err) });
    return { error: "No pudimos guardar la asociación. Intentá de nuevo." };
  }
  if (!saved) return { error: "La cuenta elegida no existe. Actualizá la página." };
  revalidatePath("/mensajes/conexion");
  const warning = await syncPageSubscription(pageId, accountId !== null);
  return warning ? { ok: true, warning } : { ok: true };
}

/** Suscribe o da de baja la Página según tenga cuenta. Devuelve un aviso para mostrar si Meta no lo confirmó. */
async function syncPageSubscription(pageId: string, subscribe: boolean): Promise<string | undefined> {
  let pageToken: string;
  try {
    const encrypted = await getMetaPageEncryptedToken(pageId);
    if (!encrypted) return undefined;
    pageToken = decryptSecret(encrypted, tokenKeyFromEnv());
  } catch (err) {
    console.error("meta-conexion", { paso: "token-pagina", error: errorName(err) });
    return subscribe ? "Se guardó la cuenta, pero no se pudo leer el token de la Página para recibir sus mensajes. Volvé a conectar las Páginas." : undefined;
  }
  const result = subscribe
    ? await subscribePageToMessages(fetch, pageId, pageToken)
    : await unsubscribePageFromMessages(fetch, pageId, pageToken);
  if (result.ok) return undefined;
  const reason = withoutSecret(result.message, pageToken);
  if (!subscribe) {
    console.error("meta-conexion", { paso: "baja-suscripcion", code: result.code });
    return undefined;
  }
  return `Se guardó la cuenta, pero Meta no confirmó la suscripción a los mensajes (${reason}). Volvé a conectar las Páginas.`;
}

const TOKEN_UNREADABLE = "No se pudo leer el token de la Página. Un admin tiene que volver a conectar las Páginas.";
const NEW_INBOUND = "Llegó un mensaje nuevo en esta conversación. Revisá la consulta y la respuesta antes de enviar.";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

/** El último mensaje de la persona que se veía en pantalla: `null` (no había) o una fecha ISO. `undefined` si no es válido. */
function seenInboundMs(value: unknown): number | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string" || !ISO_DATE.test(value)) return undefined;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? undefined : ms;
}

/**
 * Envía por Instagram la respuesta guardada del caso. Solo cuando una persona lo pide; nunca se reintenta solo.
 * `seenLastInboundAt` es el último mensaje de la persona que se veía en pantalla: si llegó otro, no se envía.
 * Con la conversación marcada como "enviando" se vuelve a leer el caso: si cambió en el medio, no se envía.
 */
export async function sendMetaReplyAction(caseId: string, seenLastInboundAt: string | null): Promise<{ ok: true } | { error: string }> {
  const session = await messagesSession();
  if (!session) return { error: "Sin permiso." };
  if (typeof caseId !== "string" || !UUID.test(caseId)) return { error: "La consulta no es válida." };
  const seenMs = seenInboundMs(seenLastInboundAt);
  if (seenMs === undefined) return { error: "La consulta no es válida." };

  const first = await getCaseForSend(caseId);
  if (!first) return { error: "La consulta no llegó por Instagram o ya no existe. Actualizá la página." };
  if (first.platform === "FACEBOOK") return { error: "Esta conversación es de Facebook: respondela desde Meta Business Suite." };
  if ((first.lastInboundAt?.getTime() ?? null) !== seenMs) {
    revalidatePath("/mensajes");
    return { error: NEW_INBOUND };
  }
  const firstStatus = asMessageStatus(first.status);
  if (!firstStatus) return { error: "La consulta cambió de estado. Actualizá la página." };
  const firstBlock = instagramSendBlock({ status: firstStatus, replyText: first.replyText, lastInboundAt: first.lastInboundAt, now: new Date() });
  if (firstBlock) return { error: firstBlock };

  const now = new Date();
  if (!(await acquireSendLock(first.conversationId, now))) {
    return { error: "Ya se está enviando una respuesta en esta conversación. Esperá unos segundos." };
  }
  let result: { ok: true } | { error: string };
  try {
    result = await sendWithLock(caseId, first, seenMs, session.sub, now);
  } finally {
    try {
      await releaseSendLock(first.conversationId, now);
    } catch (err) {
      // El bloqueo vence solo a los SEND_LOCK_MS; no se le muestra un error a quien ya envió.
      console.error("meta-envio", { paso: "liberar", error: errorName(err) });
    }
  }
  revalidatePath("/mensajes");
  return result;
}

async function sendWithLock(
  caseId: string,
  first: { status: string; replyText: string | null },
  seenMs: number | null,
  userId: string,
  now: Date,
): Promise<{ ok: true } | { error: string }> {
  const current = await getCaseForSend(caseId);
  if (!current) return { error: "La consulta ya no existe. Actualizá la página." };
  // Un mensaje nuevo de la persona entre la primera lectura y el bloqueo cambia lastInboundAt.
  if ((current.lastInboundAt?.getTime() ?? null) !== seenMs) return { error: NEW_INBOUND };
  if (current.status !== first.status || current.replyText !== first.replyText) {
    return { error: "La consulta cambió mientras enviabas. Revisala y volvé a intentar." };
  }
  const status = asMessageStatus(current.status);
  if (!status) return { error: "La consulta cambió de estado. Actualizá la página." };
  const block = instagramSendBlock({ status, replyText: current.replyText, lastInboundAt: current.lastInboundAt, now });
  if (block) return { error: block };

  let pageToken: string;
  try {
    pageToken = decryptSecret(current.encryptedToken, tokenKeyFromEnv());
  } catch {
    return { error: TOKEN_UNREADABLE };
  }

  const text = (current.replyText ?? "").trim();
  const recordSent = async (messageId: string): Promise<{ ok: true } | { error: string }> => {
    try {
      await recordSentReply({ caseId, conversationId: current.conversationId, messageId, text, userId, sentAt: new Date() });
    } catch (err) {
      // La persona ya recibió el mensaje: nunca invitar a reintentar sin revisar.
      console.error("meta-envio", { paso: "registrar-envio", error: errorName(err) });
      return { error: "La respuesta se envió, pero no se pudo registrar. Revisá la conversación antes de volver a enviar." };
    }
    return { ok: true };
  };

  const sent = await sendInstagramMessage(fetch, current.pageId, pageToken, current.userId, text);
  if (sent.ok) return recordSent(sent.data.messageId);

  // Sin código, Meta pudo haber entregado el mensaje igual: si su eco ya llegó mientras duraba el bloqueo,
  // la respuesta salió. Se registra como enviada, a nombre de quien la envió, y no se invita a reintentar.
  if (sent.code === null) {
    let unattributedSinceLock: string[] = [];
    try {
      unattributedSinceLock = await listUnattributedOutboundSince(current.conversationId, now);
    } catch (err) {
      console.error("meta-envio", { paso: "conciliar", error: errorName(err) });
    }
    const echoId = echoOfUncertainSend({ code: sent.code, unattributedSinceLock });
    if (echoId) return recordSent(echoId);
  }

  const notice = sendFailureNotice({ code: sent.code, message: withoutSecret(sent.message, pageToken) });
  try {
    await recordSendFailure(caseId, userId, notice);
  } catch (err) {
    console.error("meta-envio", { paso: "registrar-fallo", error: errorName(err) });
  }
  return { error: notice };
}

/** El hilo para el navegador: sin los ids de Meta de la persona ni de la Página, que la pantalla no usa. */
export type MetaThreadView = {
  platform: "INSTAGRAM" | "FACEBOOK";
  userName: string | null;
  messages: { direction: "in" | "out"; text: string | null; attachments: { type: string; url: string | null }[]; sentAt: string; sentByName: string | null }[];
};

export async function getMetaThreadAction(conversationId: string): Promise<{ ok: true; thread: MetaThreadView } | { error: string }> {
  const session = await messagesSession();
  if (!session) return { error: "Sin permiso." };
  if (typeof conversationId !== "string" || !UUID.test(conversationId)) return { error: "La conversación no es válida." };
  let thread: Awaited<ReturnType<typeof getMetaThread>>;
  try {
    thread = await getMetaThread(conversationId);
  } catch (err) {
    console.error("meta-hilo", { error: errorName(err) });
    return { error: "No pudimos cargar la conversación. Intentá de nuevo." };
  }
  if (!thread) return { error: "La conversación ya no existe. Actualizá la página." };
  return {
    ok: true,
    thread: {
      platform: thread.platform,
      userName: thread.userName,
      messages: thread.messages.map((message) => ({ ...message, sentAt: message.sentAt.toISOString() })),
    },
  };
}

export async function deleteMetaConversationAction(conversationId: string): Promise<{ ok: true } | { error: string }> {
  const session = await getSession();
  if (!session || !canDeleteMessages(session)) return { error: "Solo Administración puede borrar conversaciones." };
  if (typeof conversationId !== "string" || !UUID.test(conversationId)) return { error: "La conversación no es válida." };
  let deleted: boolean;
  try {
    deleted = await deleteMetaConversation(conversationId, session.sub);
  } catch (err) {
    console.error("meta-borrado", { error: errorName(err) });
    return { error: "No pudimos borrar la conversación. Intentá de nuevo." };
  }
  if (!deleted) return { error: "La conversación ya no existe. Actualizá la página." };
  revalidatePath("/mensajes");
  return { ok: true };
}
