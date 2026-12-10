export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
import { processSubmissionEmails } from "@/lib/submission-email-queue";

function verifyCronAuth(request: Request, secret: string): boolean {
  const expected = secret.trim();
  if (!expected) return false;

  const authRaw = request.headers.get("authorization")?.trim();
  if (authRaw) {
    const bearer = /^Bearer\s+(.+)$/i.exec(authRaw);
    const token = bearer ? bearer[1].trim() : authRaw;
    if (token === expected) return true;
  }

  const alt = request.headers.get("x-cron-secret")?.trim();
  if (alt === expected) return true;

  const envNamed =
    request.headers.get("cron_secret")?.trim() ??
    request.headers.get("cron-secret")?.trim();
  if (envNamed === expected) return true;

  return false;
}

/** Procesa avisos persistentes de formularios; ejecutar cada minuto. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return new Response("CRON_SECRET requerido en produccion", { status: 503 });
  }
  if (secret) {
    if (!verifyCronAuth(request, secret)) {
      return new Response("Unauthorized", { status: 401 });
    }
  }

  try {
    return Response.json({ ok: true, ...await processSubmissionEmails() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("No se pudo procesar la cola de avisos", error instanceof Error ? error.name : "Error");
    return Response.json({ ok: false, error: "No se pudo procesar la cola. Revisá la configuración y los avisos." }, { status: 503 });
  }
}
