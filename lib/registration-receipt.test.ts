import assert from "node:assert/strict";
import { test } from "node:test";
import { registrationCode, registeredPersonName } from "./registration-receipt";

test("registration codes preserve the full receipt identifier and match the public receipt", () => {
  const id = "6aa2b42c-a2b3-4320-b8f0-6c22ee785e28";
  assert.equal(registrationCode(id), "INS-6B9R7S62M3KE297OB5LMX2QZS");
  assert.notEqual(registrationCode(id), registrationCode("6aa2b42c-a2b3-4320-b8f0-6c22ee785e29"));
  assert.equal(registrationCode("invalid"), "");
});
test("area list extracts a person's name from the historical field, never an unrelated answer", () => {
  const fields = [{ name: "persona", label: "Nombre y apellido", type: "text" }];
  assert.equal(registeredPersonName(fields, { persona: " Ana Pérez ", dni: "12345678" }), "Ana Pérez");
  assert.equal(registeredPersonName([], { nombre: "No mostrar", email: "privado" }), "");
  assert.equal(registeredPersonName([{ name: "empresa", label: "Nombre de empresa", type: "text" }], { empresa: "Comercio" }), "");
});
