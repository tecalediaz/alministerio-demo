import assert from "node:assert/strict";
import test from "node:test";
import { decryptSecret, encryptSecret } from "./token-crypto";

const KEY = Buffer.alloc(32, 7).toString("base64");

test("cifra y descifra el mismo texto", () => {
  assert.equal(decryptSecret(encryptSecret("EAAB-token", KEY), KEY), "EAAB-token");
});

test("dos cifrados del mismo texto son distintos y no contienen el texto", () => {
  const a = encryptSecret("EAAB-token", KEY), b = encryptSecret("EAAB-token", KEY);
  assert.notEqual(a, b);
  assert.doesNotMatch(a, /EAAB-token/);
  assert.match(a, /^v1\./);
});

test("otra clave o un blob alterado no descifran", () => {
  const blob = encryptSecret("EAAB-token", KEY);
  assert.throws(() => decryptSecret(blob, Buffer.alloc(32, 8).toString("base64")), /No se pudo descifrar el token/);
  const alterado = blob.slice(0, -2) + (blob.endsWith("AA") ? "BB" : "AA");
  assert.throws(() => decryptSecret(alterado, KEY), /No se pudo descifrar el token/);
});

test("una clave que no mide 32 bytes se rechaza", () => {
  assert.throws(() => encryptSecret("x", Buffer.alloc(16).toString("base64")), /META_TOKEN_KEY/);
});
