import { hasValidSignature, parseMetaWebhook, type MetaMessageEvent } from "./webhook";

export type WebhookDeps = {
  appSecret: string | undefined;
  /** Guarda el mensaje; devuelve el id de una conversación que todavía no tiene nombre, o `null`. */
  ingest: (event: MetaMessageEvent) => Promise<string | null>;
};

export type WebhookResult = { status: number; body: string; needNames: string[] };

function fail(status: number, body: string): WebhookResult {
  return { status, body, needNames: [] };
}

function codeOf(x: unknown): string | null {
  if (typeof x !== "object" || x === null || !("code" in x)) return null;
  const code = (x as { code: unknown }).code;
  return typeof code === "string" ? code : null;
}

/**
 * Lo que se registra de una falla al guardar: el nombre del error y su código (SQLSTATE si vino de la base;
 * Drizzle lo deja en `cause`). Nunca el mensaje, que puede llevar la consulta con el texto de la persona.
 */
function storageFailure(err: unknown): { error: string; code: string | null } {
  if (!(err instanceof Error)) return { error: "desconocido", code: null };
  return { error: err.name, code: codeOf(err) ?? codeOf(err.cause) };
}

/** Atiende el POST de Meta: verifica la firma, lee los mensajes y los guarda uno por uno, en orden. */
export async function handleMetaWebhookPost(rawBody: string, signature: string | null, deps: WebhookDeps): Promise<WebhookResult> {
  if (!deps.appSecret) return fail(503, "Webhook sin configurar");
  if (!hasValidSignature(rawBody, signature, deps.appSecret)) return fail(401, "Firma inválida");
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return fail(400, "Cuerpo inválido");
  }
  const needNames = new Set<string>();
  try {
    for (const event of parseMetaWebhook(parsed)) {
      const conversationId = await deps.ingest(event);
      if (conversationId) needNames.add(conversationId);
    }
  } catch (err) {
    console.error("meta-webhook", storageFailure(err));
    // Los nombres de lo que ya se guardó se piden igual: en el reintento esos mensajes vuelven como repetidos.
    return { status: 500, body: "Error al guardar", needNames: [...needNames] };
  }
  return { status: 200, body: "EVENT_RECEIVED", needNames: [...needNames] };
}
