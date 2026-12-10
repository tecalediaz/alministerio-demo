export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
import { cronRequestAuthorized } from "@/lib/auth/cron-auth";
import { processSubmissionEmails } from "@/lib/submission-email-queue";

/** Procesa avisos persistentes de formularios; ejecutar cada minuto. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return new Response("CRON_SECRET requerido en produccion", { status: 503 });
  }
  if (!cronRequestAuthorized(request.headers, secret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    return Response.json({ ok: true, ...await processSubmissionEmails() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("No se pudo procesar la cola de avisos", error instanceof Error ? error.name : "Error");
    return Response.json({ ok: false, error: "No se pudo procesar la cola. Revisá la configuración y los avisos." }, { status: 503 });
  }
}
