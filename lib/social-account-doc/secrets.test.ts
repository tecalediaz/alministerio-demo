import assert from "node:assert/strict";
import test from "node:test";
import { decryptAccountPassword, encryptAccountPassword, isEncryptedAccountPassword } from "./password-crypto";
import { structuredSocialAccountDocInputSchema, type StructuredSocialAccountDoc } from "./schema";
import { findStoredPassword, mergeDocForStorage, sealPlainPasswordsInRawDoc, toClientDoc } from "./secrets";

const KEY = Buffer.alloc(32, 3);
const ID = "3f1c2b8e-0000-4000-8000-000000000001";

const stored: StructuredSocialAccountDoc = {
  summary: "Cuenta",
  highlights: [],
  sections: [],
  socialNetworks: [
    { platform: "INSTAGRAM", username: "ig", password: "vieja-en-plano", profileUrl: "https://instagram.com/ig/" },
    { platform: "FACEBOOK", username: "fb", password: encryptAccountPassword("fb-secreta", KEY) },
    { platform: "X", username: "x" },
  ],
};

test("el navegador recibe solo si hay contraseña y una referencia, nunca el valor", () => {
  const client = toClientDoc(ID, stored);
  const json = JSON.stringify(client);
  assert.doesNotMatch(json, /vieja-en-plano|enc:v1:|"password"/);
  assert.equal(client.socialNetworks?.[0]?.hasPassword, true);
  assert.ok(client.socialNetworks?.[0]?.passwordRef);
  assert.equal(client.socialNetworks?.[2]?.hasPassword, false);
  assert.equal(client.socialNetworks?.[2]?.passwordRef, undefined);
});

test("la referencia encuentra la contraseña guardada y se descifra", () => {
  const client = toClientDoc(ID, stored);
  const fb = findStoredPassword(ID, stored, client.socialNetworks![1]!.passwordRef!);
  assert.equal(fb?.platform, "FACEBOOK");
  assert.equal(decryptAccountPassword(fb!.stored, KEY), "fb-secreta");
  assert.equal(findStoredPassword("otra-cuenta", stored, client.socialNetworks![1]!.passwordRef!), null);
});

test("editar sin tocar la contraseña la conserva; una nueva se cifra; vacía la quita", () => {
  const client = toClientDoc(ID, stored);
  const [ig, fb, x] = client.socialNetworks!;
  const input = structuredSocialAccountDocInputSchema.parse({
    ...client,
    socialNetworks: [
      { ...ig, notes: "cambié solo las notas" },
      { ...fb, passwordRef: undefined, hasPassword: false },
      { ...x, newPassword: "nueva-x" },
    ],
  });
  const res = mergeDocForStorage(ID, input, stored, KEY);
  assert.ok(res.ok);
  const [igOut, fbOut, xOut] = res.doc.socialNetworks!;
  assert.equal(igOut!.password, "vieja-en-plano");
  assert.equal(igOut!.notes, "cambié solo las notas");
  assert.equal(fbOut!.password, undefined);
  assert.ok(isEncryptedAccountPassword(xOut!.password!));
  assert.equal(decryptAccountPassword(xOut!.password!, KEY), "nueva-x");
  assert.equal("newPassword" in xOut!, false);
  assert.equal("passwordRef" in igOut!, false);
});

test("sin clave, la contraseña nueva se guarda en texto plano con aviso", () => {
  const warnings: string[] = [];
  const input = structuredSocialAccountDocInputSchema.parse({
    summary: "Cuenta",
    socialNetworks: [{ platform: "TIKTOK", newPassword: "tk-secreta" }],
  });
  const res = mergeDocForStorage(ID, input, null, null, (m) => warnings.push(m));
  assert.ok(res.ok);
  assert.equal(res.doc.socialNetworks![0]!.password, "tk-secreta");
  assert.equal(warnings.length, 1);
});

test("una referencia que ya no existe se trata como cambio de otra persona", () => {
  const input = structuredSocialAccountDocInputSchema.parse({
    summary: "Cuenta",
    socialNetworks: [{ platform: "INSTAGRAM", passwordRef: "no-existe" }],
  });
  assert.deepEqual(mergeDocForStorage(ID, input, stored, KEY), { ok: false, reason: "stale" });
});

test("el enlace del perfil solo acepta https:// o http:// al guardar", () => {
  const bad = structuredSocialAccountDocInputSchema.safeParse({
    summary: "Cuenta",
    socialNetworks: [{ platform: "INSTAGRAM", profileUrl: "javascript:alert(1)" }],
  });
  assert.equal(bad.success, false);
  assert.match(bad.error!.issues[0]!.message, /Instagram.*https:\/\//);
  for (const profileUrl of ["https://www.instagram.com/x/", "http://x.com/y", "", undefined]) {
    assert.equal(
      structuredSocialAccountDocInputSchema.safeParse({ summary: "C", socialNetworks: [{ platform: "X", profileUrl }] }).success,
      true,
    );
  }
});

test("migración: cifra solo lo que está en plano, sin tocar el resto, y es idempotente", () => {
  const raw = { summary: "C", extra: 1, socialNetworks: [...stored.socialNetworks!, "raro"] };
  const counted = sealPlainPasswordsInRawDoc(raw, null);
  assert.equal(counted.plain, 1);
  assert.equal(counted.doc, raw);

  const first = sealPlainPasswordsInRawDoc(raw, KEY);
  assert.equal(first.plain, 1);
  const nets = (first.doc as typeof raw).socialNetworks as { password?: string }[];
  assert.ok(isEncryptedAccountPassword(nets[0]!.password!));
  assert.equal(decryptAccountPassword(nets[0]!.password!, KEY), "vieja-en-plano");
  assert.equal(nets[1]!.password, stored.socialNetworks![1]!.password);
  assert.equal((first.doc as typeof raw).extra, 1);

  const second = sealPlainPasswordsInRawDoc(first.doc, KEY);
  assert.equal(second.plain, 0);
  assert.equal(second.doc, first.doc);
});
