import { after } from "next/server";
import { fillSenderNames, ingestMessageEvent } from "@/lib/meta/store";
import { verifyChallenge } from "@/lib/meta/webhook";
import { handleMetaWebhookPost } from "@/lib/meta/webhook-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Verificación de la suscripción: Meta manda el desafío y espera que se lo devolvamos. */
export async function GET(request: Request) {
  const challenge = verifyChallenge(new URL(request.url).searchParams, process.env.META_VERIFY_TOKEN ?? "");
  return challenge === null ? new Response("Forbidden", { status: 403 }) : new Response(challenge, { status: 200 });
}

/**
 * Avisos de mensajes privados. Solo se registra el estado y la cantidad de mensajes:
 * nunca el cuerpo, textos, nombres ni ids de personas.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  let eventos = 0;
  const result = await handleMetaWebhookPost(rawBody, request.headers.get("x-hub-signature-256"), {
    appSecret: process.env.META_APP_SECRET,
    ingest: (event) => {
      eventos += 1;
      return ingestMessageEvent(event, new Date());
    },
  });
  console.info("meta-webhook", { status: result.status, eventos });
  const needNames = result.needNames;
  if (needNames.length > 0) {
    after(async () => {
      try {
        await fillSenderNames(needNames);
      } catch (err) {
        console.error("meta-nombres", { error: err instanceof Error ? err.name : "desconocido" });
      }
    });
  }
  return new Response(result.body, { status: result.status });
}
