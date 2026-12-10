import assert from "node:assert/strict";
import test from "node:test";
import {
  businessSuiteInboxUrl,
  caseTextFor,
  echoClosesCase,
  echoOfUncertainSend,
  inboundCaseAction,
  instagramSendBlock,
  instagramWindow,
  instagramWindowText,
  metaCaseControls,
  sendFailureNotice,
  sendFailurePrefix,
  shortDuration,
} from "./cases";

test("el texto del caso usa el mensaje o describe el adjunto", () => {
  assert.equal(caseTextFor("  ¿Hay cupos?  ", []), "¿Hay cupos?");
  assert.equal(caseTextFor(null, [{ type: "image" }]), "[Adjunto: imagen]");
  assert.equal(caseTextFor("", [{ type: "audio" }, { type: "file" }]), "[Adjunto: audio, archivo]");
  assert.equal(caseTextFor(null, [{ type: "ig_reel" }]), "[Adjunto: contenido]");
  assert.equal(caseTextFor(null, []), "[Mensaje sin texto]");
  assert.equal(caseTextFor("a".repeat(10_500), []).length, 10_000);
});

test("sin caso abierto se crea uno; con caso abierto se suma", () => {
  assert.deepEqual(inboundCaseAction(null, "hola"), { kind: "create", originalMessage: "hola" });
  assert.deepEqual(inboundCaseAction({ id: "c", status: "new", originalMessage: "hola" }, "¿hay cupos?"),
    { kind: "append", caseId: "c", originalMessage: "hola\n¿hay cupos?", clearWhatsappDraft: true });
  assert.equal((inboundCaseAction({ id: "c", status: "sent_to_area", originalMessage: "x" }, "y") as { clearWhatsappDraft: boolean }).clearWhatsappDraft, false);
  assert.equal((inboundCaseAction({ id: "c", status: "new", originalMessage: "a".repeat(9_999) }, "bcd") as { originalMessage: string }).originalMessage.length, 10_000);
});

test("un eco cierra el caso solo si es nuevo y no hay un envío en curso", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const open = { id: "c", status: "ready_to_reply" as const, originalMessage: "x" };
  const times = { echoSentAt: now, lastInboundAt: new Date(now.getTime() - 300_000) };
  assert.equal(echoClosesCase({ insertedNew: true, openCase: open, sendingSince: null, now, ...times }), true);
  assert.equal(echoClosesCase({ insertedNew: false, openCase: open, sendingSince: null, now, ...times }), false);
  assert.equal(echoClosesCase({ insertedNew: true, openCase: null, sendingSince: null, now, ...times }), false);
  assert.equal(echoClosesCase({ insertedNew: true, openCase: open, sendingSince: new Date(now.getTime() - 30_000), now, ...times }), false);
  assert.equal(echoClosesCase({ insertedNew: true, openCase: open, sendingSince: new Date(now.getTime() - 120_000), now, ...times }), false);
  assert.equal(echoClosesCase({ insertedNew: true, openCase: open, sendingSince: new Date(now.getTime() - 121_000), now, ...times }), true);
});

test("un eco cierra el caso solo si salió más de 60 s después del último mensaje de la persona", () => {
  const inbound = new Date("2026-12-10T12:00:00Z");
  const open = { id: "c", status: "new" as const, originalMessage: "x" };
  const at = (ms: number) => new Date(inbound.getTime() + ms);
  const closes = (echoSentAt: Date, lastInboundAt: Date | null, sendingSince: Date | null = null) =>
    echoClosesCase({ insertedNew: true, openCase: open, sendingSince, now: at(120_000), echoSentAt, lastInboundAt });
  // Respuesta automática de la Página: llega segundos después del mensaje.
  assert.equal(closes(at(5_000), inbound), false);
  assert.equal(closes(at(60_000), inbound), false);
  assert.equal(closes(at(61_000), inbound), true);
  // Un eco viejo que llega tarde, después de un mensaje nuevo de la persona.
  assert.equal(closes(at(-30_000), inbound), false);
  assert.equal(closes(at(61_000), null), false);
  // Con un envío en curso no cierra, aunque haya pasado el margen.
  assert.equal(closes(at(61_000), inbound, at(100_000)), false);
});

test("Instagram no deja enviar fuera de regla y explica por qué", () => {
  const now = new Date("2026-12-10T12:00:00Z"), recent = new Date("2026-12-10T10:00:00Z");
  assert.equal(instagramSendBlock({ status: "ready_to_reply", replyText: "Hola", lastInboundAt: recent, now }), null);
  assert.equal(instagramSendBlock({ status: "responded", replyText: "Hola", lastInboundAt: recent, now }), "Esta consulta ya se respondió.");
  assert.equal(instagramSendBlock({ status: "new", replyText: " ", lastInboundAt: recent, now }), "Primero escribí la respuesta.");
  assert.equal(instagramSendBlock({ status: "ready_to_reply", replyText: "a".repeat(1001), lastInboundAt: recent, now }), "Instagram acepta hasta 1000 caracteres por mensaje. Acortá la respuesta.");
  const largo = "Instagram acepta hasta 1000 caracteres por mensaje. Acortá la respuesta.";
  const con = (replyText: string) => instagramSendBlock({ status: "ready_to_reply", replyText, lastInboundAt: recent, now });
  assert.equal(con("a".repeat(1000)), null);
  assert.equal(con("á".repeat(500)), null);
  assert.equal(con("á".repeat(501)), largo);
  assert.equal(con("😀".repeat(251)), largo);
  assert.equal(instagramSendBlock({ status: "ready_to_reply", replyText: "Hola", lastInboundAt: new Date(now.getTime() - 86_400_000), now }), null);
  const late = "Pasaron más de 24 horas desde el último mensaje de la persona. Meta no deja responder por acá.";
  assert.equal(instagramSendBlock({ status: "ready_to_reply", replyText: "Hola", lastInboundAt: new Date("2026-12-09T11:59:59Z"), now }), late);
  assert.equal(instagramSendBlock({ status: "ready_to_reply", replyText: "Hola", lastInboundAt: null, now }), late);
});

test("el aviso de envío fallido distingue la falta de respuesta de Meta", () => {
  assert.equal(sendFailureNotice({ code: null, message: "Meta no respondió a tiempo" }), "Meta no respondió a tiempo. Revisá en Instagram si la respuesta llegó antes de reintentar.");
  assert.equal(sendFailureNotice({ code: 10, message: "Sin permiso" }), "Instagram no aceptó el envío (código 10): Sin permiso. La respuesta quedó guardada; podés reintentar.");
});

test("el aviso de envío fallido no deja dos puntos seguidos", () => {
  assert.equal(sendFailureNotice({ code: null, message: "Meta respondió con error 502." }), "Meta respondió con error 502. Revisá en Instagram si la respuesta llegó antes de reintentar.");
  assert.equal(sendFailureNotice({ code: 100, message: "Invalid parameter. " }), "Instagram no aceptó el envío (código 100): Invalid parameter. La respuesta quedó guardada; podés reintentar.");
  assert.equal(sendFailureNotice({ code: 2, message: "¿Reintentar?" }), "Instagram no aceptó el envío (código 2): ¿Reintentar? La respuesta quedó guardada; podés reintentar.");
});

test("la tarjeta dice \"No se envió\" solo si Meta rechazó el envío con un código", () => {
  assert.equal(sendFailurePrefix(sendFailureNotice({ code: 10, message: "Sin permiso" })), "No se envió: ");
  assert.equal(sendFailurePrefix(sendFailureNotice({ code: null, message: "Meta no respondió a tiempo" })), "Puede que no se haya enviado: ");
  assert.equal(sendFailurePrefix(sendFailureNotice({ code: null, message: "No se pudo conectar con Meta" })), "Puede que no se haya enviado: ");
});

test("tras un envío sin respuesta de Meta, un único eco sin autor es la respuesta enviada", () => {
  assert.equal(echoOfUncertainSend({ code: null, unattributedSinceLock: ["mid.1"] }), "mid.1");
  assert.equal(echoOfUncertainSend({ code: null, unattributedSinceLock: [] }), null);
  assert.equal(echoOfUncertainSend({ code: null, unattributedSinceLock: ["mid.1", "mid.2"] }), null);
  // Con código, Meta rechazó el envío: el eco que haya es de otro mensaje.
  assert.equal(echoOfUncertainSend({ code: 10, unattributedSinceLock: ["mid.1"] }), null);
});

test("el enlace de Business Suite abre la bandeja de la Página", () => {
  assert.equal(businessSuiteInboxUrl("109661644712616"), "https://business.facebook.com/latest/inbox/all?asset_id=109661644712616");
});

test("Instagram ofrece enviar y Facebook manda a Business Suite", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  assert.deepEqual(metaCaseControls({ platform: "INSTAGRAM", pageId: "1", status: "ready_to_reply", replyText: "Hola", lastInboundAt: now, now }), { mode: "instagram", sendBlock: null });
  assert.deepEqual(metaCaseControls({ platform: "FACEBOOK", pageId: "109", status: "ready_to_reply", replyText: "Hola", lastInboundAt: now, now }), { mode: "messenger", inboxUrl: "https://business.facebook.com/latest/inbox/all?asset_id=109" });
  assert.deepEqual(metaCaseControls({ platform: "INSTAGRAM", pageId: "1", status: "responded", replyText: "Hola", lastInboundAt: now, now }), { mode: "instagram", sendBlock: "Esta consulta ya se respondió." });
});

test("ventana de 24 h de Instagram: cuánto pasó, cuánto queda y cuándo resaltar", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
  assert.equal(instagramWindow(null, now), null);
  const fresh = instagramWindow(hoursAgo(3), now)!;
  assert.equal(fresh.open, true);
  assert.equal(fresh.urgent, false);
  assert.equal(instagramWindowText(fresh), "hace 3 h · quedan 21 h");
  const urgent = instagramWindow(hoursAgo(20.5), now)!;
  assert.equal(urgent.urgent, true);
  assert.equal(instagramWindowText(urgent), "hace 20 h · quedan 3 h");
  // Justo en 4 h todavía no se resalta.
  assert.equal(instagramWindow(hoursAgo(20), now)!.urgent, false);
  const closed = instagramWindow(hoursAgo(26), now)!;
  assert.equal(closed.open, false);
  assert.equal(closed.urgent, false);
  assert.equal(instagramWindowText(closed), "hace 26 h · venció el plazo de 24 h");
  assert.equal(instagramWindowText(instagramWindow(new Date(now.getTime() - 30_000), now)!), "hace 1 min · quedan 23 h");
});

test("duraciones cortas", () => {
  assert.equal(shortDuration(0), "1 min");
  assert.equal(shortDuration(59 * 60_000), "59 min");
  assert.equal(shortDuration(60 * 60_000), "1 h");
  assert.equal(shortDuration(47.9 * 3_600_000), "47 h");
  assert.equal(shortDuration(72 * 3_600_000), "3 d");
});
