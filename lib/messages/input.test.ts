import assert from "node:assert/strict";
import test from "node:test";
import { parseCreateMessageForm } from "./input";

function validForm(): FormData {
  const form = new FormData();
  form.set("accountId", "11111111-2222-4333-8444-555555555555");
  form.set("platform", "INSTAGRAM");
  form.set("socialUsername", "@ana");
  form.set("originalMessage", "¿Dónde me inscribo?");
  return form;
}

test("requiere cuenta, red, usuario y consulta válidos", () => {
  const form = validForm();
  assert.equal(parseCreateMessageForm(form).ok, true);
  form.set("platform", "WHATSAPP");
  assert.equal(parseCreateMessageForm(form).ok, false);
  form.set("platform", "INSTAGRAM");
  form.set("originalMessage", "  ");
  assert.equal(parseCreateMessageForm(form).ok, false);
});

test("ignora área y enlace enviados por el navegador", () => {
  const form = validForm();
  form.set("areaSlug", "otra-area");
  form.set("conversationUrl", "javascript:alert(1)");
  const result = parseCreateMessageForm(form);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal("areaSlug" in result.value, false);
    assert.equal("conversationUrl" in result.value, false);
  }
});
