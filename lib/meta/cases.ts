import type { MessageStatus } from "@/lib/messages/workflow";

export const SEND_LOCK_MS = 120_000;
export const INSTAGRAM_WINDOW_MS = 86_400_000;
export const INSTAGRAM_MAX_BYTES = 1000;
export const MESSAGE_MAX_CHARS = 10_000;

function cut(value: string): string {
  return Array.from(value).slice(0, MESSAGE_MAX_CHARS).join("");
}

const ATTACHMENT_LABELS: Record<string, string> = { image: "imagen", video: "video", audio: "audio", file: "archivo" };

/** Nombre del tipo de adjunto en castellano; lo que no se reconoce es "contenido". */
export function attachmentLabel(type: string): string {
  return ATTACHMENT_LABELS[type] ?? "contenido";
}

export function caseTextFor(text: string | null, attachments: { type: string }[]): string {
  const clean = (text ?? "").trim();
  if (clean) return cut(clean);
  if (attachments.length > 0) {
    const labels = attachments.map((a) => attachmentLabel(a.type));
    return `[Adjunto: ${labels.join(", ")}]`;
  }
  return "[Mensaje sin texto]";
}

export type OpenCase = { id: string; status: MessageStatus; originalMessage: string };

export function inboundCaseAction(
  open: OpenCase | null,
  text: string,
): { kind: "create"; originalMessage: string } | { kind: "append"; caseId: string; originalMessage: string; clearWhatsappDraft: boolean } {
  if (!open) return { kind: "create", originalMessage: cut(text) };
  return {
    kind: "append",
    caseId: open.id,
    originalMessage: cut(`${open.originalMessage}\n${text}`),
    clearWhatsappDraft: open.status === "new",
  };
}

/** Un eco que sale hasta 60 s después del último mensaje de la persona es una respuesta automática de la Página. */
export const ECHO_MIN_AFTER_INBOUND_MS = 60_000;

/**
 * Si el eco de un mensaje enviado desde la red cierra el caso abierto. No lo cierra con un envío en curso
 * (lo cierra recordSentReply), ni si salió hasta 60 s después del último mensaje de la persona (respuesta
 * automática) o antes que él (un eco viejo que llegó tarde).
 */
export function echoClosesCase(input: {
  insertedNew: boolean;
  openCase: OpenCase | null;
  sendingSince: Date | null;
  now: Date;
  echoSentAt: Date;
  lastInboundAt: Date | null;
}): boolean {
  if (!input.insertedNew || !input.openCase) return false;
  if (input.sendingSince && input.now.getTime() - input.sendingSince.getTime() <= SEND_LOCK_MS) return false;
  if (!input.lastInboundAt) return false;
  return input.echoSentAt.getTime() - input.lastInboundAt.getTime() > ECHO_MIN_AFTER_INBOUND_MS;
}

export function instagramSendBlock(input: { status: MessageStatus; replyText: string | null; lastInboundAt: Date | null; now: Date }): string | null {
  if (input.status === "responded") return "Esta consulta ya se respondió.";
  const reply = (input.replyText ?? "").trim();
  if (!reply) return "Primero escribí la respuesta.";
  if (new TextEncoder().encode(reply).length > INSTAGRAM_MAX_BYTES) return `Instagram acepta hasta ${INSTAGRAM_MAX_BYTES} caracteres por mensaje. Acortá la respuesta.`;
  if (!input.lastInboundAt || input.now.getTime() - input.lastInboundAt.getTime() > INSTAGRAM_WINDOW_MS) {
    return "Pasaron más de 24 horas desde el último mensaje de la persona. Meta no deja responder por acá.";
  }
  return null;
}

const REJECTED_LEAD = "Instagram no aceptó el envío";

/** El mensaje de Meta como oración: con su propio punto final o con uno agregado, nunca dos. */
function asSentence(message: string): string {
  const clean = message.trim();
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`;
}

export function sendFailureNotice(failure: { code: number | null; message: string }): string {
  if (failure.code === null) return `${asSentence(failure.message)} Revisá en Instagram si la respuesta llegó antes de reintentar.`;
  return `${REJECTED_LEAD} (código ${failure.code}): ${asSentence(failure.message)} La respuesta quedó guardada; podés reintentar.`;
}

/** Cómo empieza el aviso en la tarjeta: sin código de Meta no se sabe si el mensaje salió. */
export function sendFailurePrefix(notice: string): string {
  return notice.startsWith(REJECTED_LEAD) ? "No se envió: " : "Puede que no se haya enviado: ";
}

/**
 * Si Meta no confirmó el envío (sin código: no respondió a tiempo, no se pudo conectar o respondió algo ilegible)
 * y desde que se tomó el bloqueo llegó exactamente un eco sin autor, ese eco es la respuesta que se envió.
 */
export function echoOfUncertainSend(input: { code: number | null; unattributedSinceLock: string[] }): string | null {
  if (input.code !== null || input.unattributedSinceLock.length !== 1) return null;
  return input.unattributedSinceLock[0];
}

export function businessSuiteInboxUrl(pageId: string): string {
  return `https://business.facebook.com/latest/inbox/all?asset_id=${encodeURIComponent(pageId)}`;
}

export type MetaCaseControls = { mode: "instagram"; sendBlock: string | null } | { mode: "messenger"; inboxUrl: string };

/** Qué ofrece un caso de Meta debajo de la respuesta: enviar por Instagram, o ir a Business Suite en Facebook. */
export function metaCaseControls(input: {
  platform: "INSTAGRAM" | "FACEBOOK";
  pageId: string;
  status: MessageStatus;
  replyText: string | null;
  lastInboundAt: Date | null;
  now: Date;
}): MetaCaseControls {
  if (input.platform === "FACEBOOK") return { mode: "messenger", inboxUrl: businessSuiteInboxUrl(input.pageId) };
  return { mode: "instagram", sendBlock: instagramSendBlock(input) };
}
