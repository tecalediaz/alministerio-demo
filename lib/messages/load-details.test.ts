import assert from "node:assert/strict";
import test from "node:test";
import { messageLoadDetails } from "./load-details";

test("muestra al usuario del equipo que cargó el mensaje, no el nombre de la consulta", () => {
  const details = messageLoadDetails({
    createdAt: "2026-11-17T14:54:00.000Z",
    createdByName: "Ana López",
    createdByEmail: "ana@demo.example",
    socialUsername: "Paula Medina",
  });
  assert.equal(details.whoLabel, "Quién la cargó");
  assert.equal(details.whoValue, "Ana López");
  assert.equal(details.whoNote, null);
  assert.equal(details.date, "17 de noviembre de 2026");
  assert.equal(details.time, "11:54 a. m.");
});

test("si el equipo no tiene nombre visible, usa el email guardado", () => {
  const details = messageLoadDetails({
    createdAt: "2026-11-17T14:54:00.000Z",
    createdByName: "  ",
    createdByEmail: "ana@demo.example",
    socialUsername: "Paula Medina",
  });
  assert.equal(details.whoValue, "ana@demo.example");
  assert.match(details.whoNote ?? "", /cuenta del equipo/);
  assert.doesNotMatch(`${details.whoValue} ${details.whoNote}`, /Gabriela/);
});

test("si solo está el nombre de la consulta, lo dice sin tratarlo como carga del equipo", () => {
  const details = messageLoadDetails({
    createdAt: "2026-11-17T02:30:00.000Z",
    createdByName: null,
    createdByEmail: null,
    socialUsername: "Paula Medina",
  });
  assert.equal(details.whoLabel, "Nombre en la consulta");
  assert.equal(details.whoValue, "Paula Medina");
  assert.match(details.whoNote ?? "", /quien escribió en la red/);
  assert.match(details.whoNote ?? "", /No quedó registrado quién del equipo/);
  assert.equal(details.date, "16 de noviembre de 2026");
  assert.equal(details.time, "11:30 p. m.");
});

test("sin personas ni fecha válida no inventa datos", () => {
  const details = messageLoadDetails({ createdAt: "no-es-fecha", createdByName: "", createdByEmail: null, socialUsername: " " });
  assert.equal(details.whoValue, "No quedó registrado");
  assert.equal(details.whoNote, null);
  assert.equal(details.date, "Sin fecha");
  assert.equal(details.time, "Sin hora");
});

test("un caso que llegó por Meta dice por dónde llegó, sin hablar de quién lo cargó", () => {
  const instagram = messageLoadDetails({ createdAt: "2026-11-17T14:54:00.000Z", createdByName: null, createdByEmail: null, socialUsername: "Paula Medina", arrivedVia: "INSTAGRAM" });
  assert.equal(instagram.whoLabel, "Nombre en la consulta");
  assert.equal(instagram.whoValue, "Paula Medina");
  assert.equal(instagram.whoNote, "Es quien escribió en la red. Llegó por Instagram.");
  const facebook = messageLoadDetails({ createdAt: "2026-11-17T14:54:00.000Z", createdByName: null, createdByEmail: null, socialUsername: "Paula Medina", arrivedVia: "FACEBOOK" });
  assert.equal(facebook.whoNote, "Es quien escribió en la red. Llegó por Facebook.");
});
