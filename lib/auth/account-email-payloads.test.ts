import assert from "node:assert/strict";
import test from "node:test";
import { buildAccountApprovedEmail, buildPasswordResetEmail } from "./account-email-payloads";

test("el correo de recuperación escapa los datos y lleva el enlace", () => {
  const email = buildPasswordResetEmail("ana@example.org", "Ana <b>", "https://panel.example.org/recuperar/nueva?token=a&b");
  assert.ok(email.html.includes("Ana &lt;b&gt;"));
  assert.equal(email.html.includes("Ana <b>"), false);
  assert.ok(email.html.includes("https://panel.example.org/recuperar/nueva?token=a&amp;b"));
  assert.ok(email.text.includes("https://panel.example.org/recuperar/nueva?token=a&b"));
  assert.ok(email.text.includes("1 hora"));
});

test("el aviso de alta enlaza al ingreso y saluda con el correo si no hay nombre", () => {
  const email = buildAccountApprovedEmail("juan@example.org", "  ", "https://panel.example.org");
  assert.ok(email.text.includes("Hola, juan@example.org."));
  assert.ok(email.text.includes("https://panel.example.org/login"));
});
