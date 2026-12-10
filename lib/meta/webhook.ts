import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type MetaMessageEvent = {
  platform: "INSTAGRAM" | "FACEBOOK";
  entryId: string;
  mid: string;
  senderId: string;
  recipientId: string;
  isEcho: boolean;
  text: string | null;
  attachments: { type: string; url: string | null }[];
  sentAt: Date;
};

/** Compara dos secretos en tiempo constante: los hashes SHA-256 miden siempre lo mismo. */
function sameSecret(received: string, expected: string): boolean {
  const a = createHash("sha256").update(received, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

/** Respuesta al pedido de verificación de Meta: el desafío si el valor coincide, si no `null`. */
export function verifyChallenge(params: URLSearchParams, expected: string): string | null {
  const challenge = params.get("hub.challenge");
  const token = params.get("hub.verify_token");
  if (!expected || params.get("hub.mode") !== "subscribe" || token === null || !sameSecret(token, expected) || !challenge) {
    return null;
  }
  return challenge;
}

/** Comprueba `X-Hub-Signature-256: sha256=<hex>` contra el HMAC-SHA256 del cuerpo crudo. */
export function hasValidSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header || !appSecret || !header.startsWith("sha256=")) return false;
  const received = Buffer.from(header.slice("sha256=".length), "utf8");
  const expected = Buffer.from(createHmac("sha256", appSecret).update(rawBody).digest("hex"), "utf8");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

function obj(x: unknown): Record<string, unknown> {
  return x !== null && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
}

function lista(x: unknown): unknown[] {
  return Array.isArray(x) ? x : [];
}

function texto(x: unknown): string | null {
  return typeof x === "string" ? x : null;
}

/** Postgres no acepta el carácter nulo en `text` ni en `jsonb`: un aviso con uno fallaría para siempre. */
function sinNulos(x: string | null): string | null {
  return x === null ? null : x.replaceAll("\u0000", "");
}

function parseMessaging(platform: MetaMessageEvent["platform"], entryId: string, item: unknown): MetaMessageEvent | null {
  const m = obj(item);
  const message = obj(m.message);
  const mid = texto(message.mid);
  const senderId = texto(obj(m.sender).id);
  const recipientId = texto(obj(m.recipient).id);
  const timestamp = m.timestamp;
  if (!mid || !senderId || !recipientId) return null;
  if (typeof timestamp !== "number" || !Number.isFinite(timestamp)) return null;
  if (message.is_deleted === true) return null;
  const sentAt = new Date(timestamp);
  if (Number.isNaN(sentAt.getTime())) return null;
  const trimmed = sinNulos(texto(message.text))?.trim() ?? "";
  return {
    platform,
    entryId,
    mid,
    senderId,
    recipientId,
    isEcho: message.is_echo === true,
    text: trimmed === "" ? null : trimmed,
    attachments: lista(message.attachments).map((a) => {
      const att = obj(a);
      return { type: texto(att.type) ?? "unknown", url: sinNulos(texto(obj(att.payload).url)) };
    }),
    sentAt,
  };
}

/** Normaliza el cuerpo de un aviso en mensajes; ignora todo lo que no sea un mensaje (comentarios, lecturas, reacciones...). */
export function parseMetaWebhook(body: unknown): MetaMessageEvent[] {
  const aviso = obj(body);
  const platform = aviso.object === "instagram" ? "INSTAGRAM" : aviso.object === "page" ? "FACEBOOK" : null;
  if (!platform) return [];
  const events: MetaMessageEvent[] = [];
  for (const e of lista(aviso.entry)) {
    const entry = obj(e);
    const entryId = texto(entry.id);
    if (!entryId) continue;
    for (const item of lista(entry.messaging)) {
      const event = parseMessaging(platform, entryId, item);
      if (event) events.push(event);
    }
  }
  return events;
}

/** La persona de la conversación: el destinatario si es un eco, si no el remitente. */
export function conversationUserId(event: MetaMessageEvent): string {
  return event.isEcho ? event.recipientId : event.senderId;
}
