import assert from "node:assert/strict";
import test from "node:test";
import { buildAllAreasWhatsappText, buildAreaWhatsappText, canMoveMessageStatus, messageFilterStatuses, nextStatusForReply, parseScreenshotExtraction, resolveWhatsappDraft } from "./workflow";

test("WhatsApp agrupa consultas sin exponer cuenta, usuario ni red", () => {
  const text = buildAreaWhatsappText("Deportes", [
    { number: 104, message: "¿Dónde puedo inscribirme?", accountName: "Cuenta secreta", username: "@persona", platform: "INSTAGRAM" },
    { number: 108, message: "¿Hay cupos?", accountName: "Otra cuenta", username: "Juan Pérez", platform: "FACEBOOK" },
  ]);
  assert.match(text, /M-104\. ¿Dónde puedo inscribirme\?/);
  assert.match(text, /M-108\. ¿Hay cupos\?/);
  assert.doesNotMatch(text, /Cuenta secreta|Otra cuenta|@persona|Juan Pérez|Instagram|Facebook/i);
});

test("el texto general separa áreas y mantiene solo código y pregunta", () => {
  const text = buildAllAreasWhatsappText([
    { areaName: "Deportes", cases: [{ number: 1, message: "¿Hay cupos?", username: "@ana", platform: "X" }] },
    { areaName: "Adultos Mayores", cases: [{ number: 2, message: "¿Dónde consulto?", username: "Juan" }] },
  ]);
  assert.match(text, /\*Deportes\*[\s\S]*M-1\. ¿Hay cupos\?[\s\S]*\*Adultos Mayores\*[\s\S]*M-2\. ¿Dónde consulto\?/);
  assert.doesNotMatch(text, /@ana|Juan|\bX\b/);
});

test("no permite marcar respondido sin una respuesta lista", () => {
  assert.equal(canMoveMessageStatus("new", "responded", ""), false);
  assert.equal(canMoveMessageStatus("new", "ready_to_reply", "Respuesta directa"), true);
  assert.equal(canMoveMessageStatus("new", "ready_to_reply", ""), false);
  assert.equal(canMoveMessageStatus("sent_to_area", "ready_to_reply", ""), false);
  assert.equal(canMoveMessageStatus("sent_to_area", "ready_to_reply", "Podés inscribirte en la sede."), true);
  assert.equal(canMoveMessageStatus("ready_to_reply", "responded", "Podés inscribirte en la sede."), true);
});

test("la extracción de captura rechaza datos ajenos a las redes admitidas", () => {
  assert.deepEqual(parseScreenshotExtraction('{"message":"Hola","username":"@ana","platform":"INSTAGRAM"}'), {
    message: "Hola", username: "@ana", platform: "INSTAGRAM",
  });
  assert.equal(parseScreenshotExtraction('{"message":"Hola","username":"@ana","platform":"WHATSAPP"}'), null);
});

test("el texto editado para WhatsApp prevalece sobre el borrador generado", () => {
  const generated = buildAreaWhatsappText("Adultos Mayores", [{ number: 1, message: "Consulta" }]);
  assert.equal(resolveWhatsappDraft("  Mensaje corregido  ", generated), "Mensaje corregido");
  assert.equal(resolveWhatsappDraft(null, generated), generated);
});

test("pendientes reúne consultas nuevas, derivadas y listas para responder", () => {
  assert.deepEqual(messageFilterStatuses("pending"), ["new", "sent_to_area", "ready_to_reply"]);
  assert.deepEqual(messageFilterStatuses("responded"), ["responded"]);
  assert.equal(messageFilterStatuses("all"), null);
});

test("borrar o cambiar la respuesta de un caso enviado no lo reabre", () => {
  assert.equal(nextStatusForReply("responded", null), "responded");
  assert.equal(nextStatusForReply("responded", "Otra respuesta"), "responded");
  assert.equal(nextStatusForReply("new", "Respuesta"), "ready_to_reply");
  assert.equal(nextStatusForReply("sent_to_area", "Respuesta"), "ready_to_reply");
  assert.equal(nextStatusForReply("ready_to_reply", "  "), "new");
  assert.equal(nextStatusForReply("sent_to_area", null), "sent_to_area");
});
