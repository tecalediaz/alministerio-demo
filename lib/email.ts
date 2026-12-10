/**
 * Envío de correos con Resend (API REST, sin SDK).
 * Variables solo del servidor: RESEND_API_KEY, RESEND_FROM y APP_PUBLIC_URL.
 */

import { randomUUID } from "node:crypto";
import { isDemoMode } from "@/lib/demo/mode";

export type EmailConfig = { apiKey: string; from: string; appUrl: string };
export type EmailContent = { subject: string; html: string; text: string };
export type EmailMessage = EmailContent & { to: string };
export type EmailDelivery = { messageId: string | null; logId: string | null };

export class EmailDeliveryError extends Error {
  constructor(message: string, public readonly transient: boolean) {
    super(message);
    this.name = "EmailDeliveryError";
  }
}

const RESEND_URL = "https://api.resend.com/emails";

export function getEmailConfig(): EmailConfig {
  // Demo: configuración ficticia; sendEmail no sale a ninguna red.
  if (isDemoMode()) return { apiKey: "demo", from: "AlMinisterio Demo <demo@demo.example>", appUrl: "https://demo.example" };
  const config = {
    apiKey: process.env.RESEND_API_KEY?.trim() ?? "",
    from: process.env.RESEND_FROM?.trim() ?? "",
    appUrl: process.env.APP_PUBLIC_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "",
  };
  if (!config.apiKey || !config.from || !config.appUrl) {
    throw new EmailDeliveryError("Falta configurar RESEND_API_KEY, RESEND_FROM o APP_PUBLIC_URL.", false);
  }
  let parsed: URL;
  try {
    parsed = new URL(config.appUrl);
  } catch {
    throw new EmailDeliveryError("APP_PUBLIC_URL no es una URL válida.", false);
  }
  if (!/^https?:$/.test(parsed.protocol) || (process.env.NODE_ENV === "production" && parsed.protocol !== "https:")) {
    throw new EmailDeliveryError("APP_PUBLIC_URL tiene que usar HTTPS en producción.", false);
  }
  return config;
}

export function emailConfigured(): boolean {
  try {
    getEmailConfig();
    return true;
  } catch {
    return false;
  }
}

/**
 * Envía un correo y exige que Resend confirme con un id.
 * `idempotencyKey` evita un segundo envío si se reintenta lo mismo (Resend lo recuerda 24 h).
 */
export async function sendEmail(
  message: EmailMessage,
  config: Pick<EmailConfig, "apiKey" | "from">,
  options: { idempotencyKey?: string; fetcher?: typeof fetch } = {},
): Promise<EmailDelivery> {
  if (isDemoMode()) return { messageId: `demo-${randomUUID()}`, logId: null };
  const fetcher = options.fetcher ?? fetch;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${config.apiKey}`,
  };
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey.slice(0, 256);

  let response: Response;
  try {
    response = await fetcher(RESEND_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ from: config.from, to: [message.to], subject: message.subject, html: message.html, text: message.text }),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
  } catch {
    throw new EmailDeliveryError("No se pudo confirmar el envío con Resend.", true);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    if (response.ok) throw new EmailDeliveryError(`Respuesta inválida de Resend (${response.status}).`, true);
  }

  if (!response.ok) {
    const detail = typeof body.message === "string" ? body.message.slice(0, 500) : "";
    const transient = response.status === 429 || response.status >= 500;
    throw new EmailDeliveryError(`Resend rechazó el envío (${response.status})${detail ? `: ${detail}` : "."}`, transient);
  }
  if (typeof body.id !== "string" || !body.id) {
    throw new EmailDeliveryError("Resend no confirmó el envío.", true);
  }
  return { messageId: body.id, logId: null };
}
