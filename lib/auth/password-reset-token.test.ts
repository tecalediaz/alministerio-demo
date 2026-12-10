import assert from "node:assert/strict";
import test from "node:test";
import { buildResetUrl, generateResetToken, hashResetToken, isWellFormedResetToken, RESET_PASSWORD_PATH } from "./password-reset-token";

test("los tokens son largos, distintos y con formato válido", () => {
  const a = generateResetToken();
  const b = generateResetToken();
  assert.notEqual(a, b);
  assert.equal(a.length, 43);
  assert.equal(isWellFormedResetToken(a), true);
});

test("rechaza tokens con otro formato", () => {
  for (const value of ["", "corto", `${generateResetToken()}x`, "a".repeat(42) + "=", null, 123]) {
    assert.equal(isWellFormedResetToken(value), false, String(value));
  }
});

test("en la base va el hash, no el token", () => {
  const token = generateResetToken();
  const hash = hashResetToken(token);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hash, hashResetToken(token));
  assert.ok(!hash.includes(token));
});

test("el enlace apunta a la pantalla de contraseña nueva del panel", () => {
  const url = new URL(buildResetUrl("https://panel.example.org", "abc_DEF-123"));
  assert.equal(url.origin, "https://panel.example.org");
  assert.equal(url.pathname, RESET_PASSWORD_PATH);
  assert.equal(url.searchParams.get("token"), "abc_DEF-123");
});
