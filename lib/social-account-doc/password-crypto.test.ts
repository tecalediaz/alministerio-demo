import assert from "node:assert/strict";
import test from "node:test";
import {
  ACCOUNT_PASSWORD_PREFIX,
  AccountPasswordDecryptError,
  AccountsSecretsKeyError,
  accountPasswordRef,
  accountsSecretsKeyFromEnv,
  decryptAccountPassword,
  encryptAccountPassword,
  isEncryptedAccountPassword,
  sealAccountPassword,
} from "./password-crypto";

const KEY = Buffer.alloc(32, 7);
const KEY_B64 = KEY.toString("base64");

test("ida y vuelta: cifra y descifra la misma contraseña", () => {
  for (const plain of ["Secreta123!", "ñandú con espacios y emojis 🎉", ""]) {
    assert.equal(decryptAccountPassword(encryptAccountPassword(plain, KEY), KEY), plain);
  }
});

test("el valor cifrado lleva el prefijo, no contiene el texto y cambia en cada cifrado", () => {
  const a = encryptAccountPassword("Secreta123!", KEY);
  const b = encryptAccountPassword("Secreta123!", KEY);
  assert.ok(a.startsWith(ACCOUNT_PASSWORD_PREFIX));
  assert.ok(isEncryptedAccountPassword(a));
  assert.notEqual(a, b);
  assert.doesNotMatch(a, /Secreta123/);
});

test("un valor viejo en texto plano se lee tal cual, con o sin clave", () => {
  assert.equal(decryptAccountPassword("vieja-en-plano", KEY), "vieja-en-plano");
  assert.equal(decryptAccountPassword("vieja-en-plano", null), "vieja-en-plano");
  assert.equal(isEncryptedAccountPassword("vieja-en-plano"), false);
});

test("clave faltante: no descifra lo cifrado y al guardar deja el texto plano con aviso sin datos", () => {
  const blob = encryptAccountPassword("Secreta123!", KEY);
  assert.throws(() => decryptAccountPassword(blob, null), AccountPasswordDecryptError);

  const warnings: string[] = [];
  const stored = sealAccountPassword("Secreta123!", null, (m) => warnings.push(m));
  assert.equal(stored, "Secreta123!");
  assert.equal(warnings.length, 1);
  assert.doesNotMatch(warnings[0]!, /Secreta123/);

  const sealed = sealAccountPassword("Secreta123!", KEY, (m) => warnings.push(m));
  assert.ok(isEncryptedAccountPassword(sealed));
  assert.equal(warnings.length, 1);
});

test("otra clave o un valor alterado no descifran", () => {
  const blob = encryptAccountPassword("Secreta123!", KEY);
  assert.throws(() => decryptAccountPassword(blob, Buffer.alloc(32, 8)), AccountPasswordDecryptError);
  const [iv, tag, data] = blob.slice(ACCOUNT_PASSWORD_PREFIX.length).split(".");
  const flipped = Buffer.from(data!, "base64url");
  flipped[0] = flipped[0]! ^ 1;
  const tampered = `${ACCOUNT_PASSWORD_PREFIX}${iv}.${tag}.${flipped.toString("base64url")}`;
  assert.throws(() => decryptAccountPassword(tampered, KEY), AccountPasswordDecryptError);
  assert.throws(() => decryptAccountPassword(`${ACCOUNT_PASSWORD_PREFIX}basura`, KEY), AccountPasswordDecryptError);
});

test("la clave se lee del entorno: ausente es null, mal formada lanza", () => {
  assert.equal(accountsSecretsKeyFromEnv({}), null);
  assert.equal(accountsSecretsKeyFromEnv({ ACCOUNTS_SECRETS_KEY: "  " }), null);
  assert.deepEqual(accountsSecretsKeyFromEnv({ ACCOUNTS_SECRETS_KEY: KEY_B64 }), KEY);
  assert.throws(
    () => accountsSecretsKeyFromEnv({ ACCOUNTS_SECRETS_KEY: Buffer.alloc(16).toString("base64") }),
    AccountsSecretsKeyError,
  );
});

test("la referencia es estable, depende de la cuenta y no contiene la contraseña", () => {
  const ref = accountPasswordRef("cuenta-1", "Secreta123!");
  assert.equal(ref, accountPasswordRef("cuenta-1", "Secreta123!"));
  assert.notEqual(ref, accountPasswordRef("cuenta-2", "Secreta123!"));
  assert.doesNotMatch(ref, /Secreta/);
});
