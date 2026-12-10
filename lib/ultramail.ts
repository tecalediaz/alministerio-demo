import { isDemoMode } from "./demo/mode";
import { buildUltramailPayload } from "./submission-tools";

export type UltramailConfig = { url: string; apiKey: string; templateId: string; senderId: string; appUrl: string };
export type NoticeJob = { recipient: string; submission: { id: string; areaSlug: string; tramiteTitle: string; createdAt: Date }; areaName?: string };
export class EmailDeliveryError extends Error {
  constructor(message: string, public readonly transient: boolean) { super(message); this.name = "EmailDeliveryError"; }
}

export function getUltramailConfig(): UltramailConfig {
  // En la demo no hay servicio de correo: la configuración es de fantasía y el envío se simula.
  if (isDemoMode()) return { url: "https://correo.demo.example", apiKey: "demo", templateId: "demo", senderId: "demo", appUrl: "https://panel.demo.example" };
  const config = { url: process.env.ULTRAMAIL_URL?.trim() ?? "", apiKey: process.env.ULTRAMAIL_API_KEY?.trim() ?? "", templateId: process.env.ULTRAMAIL_TEMPLATE_ID?.trim() ?? "", senderId: process.env.ULTRAMAIL_SENDER_ID?.trim() ?? "", appUrl: process.env.APP_PUBLIC_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "" };
  if (Object.values(config).some((v) => !v)) throw new EmailDeliveryError("Falta configurar URL, API key, plantilla, remitente de Ultramail o APP_PUBLIC_URL.", false);
  for (const address of [config.url, config.appUrl]) {
    const parsed = new URL(address);
    if (!/^https?:$/.test(parsed.protocol) || (process.env.NODE_ENV === "production" && parsed.protocol !== "https:")) throw new EmailDeliveryError("Las URL de envío y resultado deben ser válidas y usar HTTPS en producción.", false);
  }
  return config;
}

export async function sendUltramailNotice(job: NoticeJob, config: UltramailConfig, fetcher: typeof fetch = fetch): Promise<{ messageId: string | null; logId: string | null }> {
  if (isDemoMode()) return { messageId: `demo-${job.submission.id}`, logId: null };
  let response: Response;
  try {
    response = await fetcher(new URL("/api/send", config.url), {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": config.apiKey },
      body: JSON.stringify(buildUltramailPayload(job.submission, job.recipient, { ...config, areaName: job.areaName })),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
  } catch {
    throw new EmailDeliveryError("No se pudo confirmar la entrega a Ultramail.", true);
  }
  let body: Record<string, unknown>;
  try { body = await response.json(); } catch { throw new EmailDeliveryError(`Respuesta inválida de Ultramail (${response.status}).`, response.status >= 500 || response.status === 429); }
  if (!response.ok || body.success !== true) {
    const message = typeof body.error === "string" ? body.error.slice(0, 1000) : `Ultramail no confirmó el envío (${response.status}).`;
    const configuration = /template not found|sender not found|no default sender|invalid api key|disabled|authentication|credentials/i.test(message);
    throw new EmailDeliveryError(message, !configuration && (response.status >= 500 || response.status === 429));
  }
  return { messageId: typeof body.messageId === "string" ? body.messageId : null, logId: typeof body.logId === "string" ? body.logId : null };
}
