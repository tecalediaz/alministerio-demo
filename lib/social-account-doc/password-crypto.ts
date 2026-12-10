import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Cifrado de las contraseñas de redes guardadas en `social_account_docs.structured_doc`.
 * Mismo enfoque que `lib/meta/token-crypto.ts` (AES-256-GCM, IV aleatorio de 12 bytes),
 * con una clave propia (`ACCOUNTS_SECRETS_KEY`) y un prefijo reconocible.
 * Los valores sin prefijo son contraseñas viejas en texto plano y se leen tal cual.
 */
export const ACCOUNT_PASSWORD_PREFIX = "enc:v1:";
const IV_BYTES = 12;

export class AccountsSecretsKeyError extends Error {}
export class AccountPasswordDecryptError extends Error {}

export function parseAccountsSecretsKey(keyBase64: string): Buffer {
  const key = Buffer.from(keyBase64.trim(), "base64");
  if (key.length !== 32) {
    throw new AccountsSecretsKeyError("ACCOUNTS_SECRETS_KEY debe ser base64 de 32 bytes");
  }
  return key;
}

/** `null` si la variable no está configurada; lanza si está mal formada. */
export function accountsSecretsKeyFromEnv(env: Record<string, string | undefined> = process.env): Buffer | null {
  const raw = env.ACCOUNTS_SECRETS_KEY?.trim();
  if (!raw) return null;
  return parseAccountsSecretsKey(raw);
}

export function isEncryptedAccountPassword(value: string): boolean {
  return value.startsWith(ACCOUNT_PASSWORD_PREFIX);
}

export function encryptAccountPassword(plain: string, key: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ACCOUNT_PASSWORD_PREFIX}${[iv, tag, data].map((b) => b.toString("base64url")).join(".")}`;
}

/** Devuelve la contraseña legible. Un valor viejo en texto plano se devuelve tal cual. */
export function decryptAccountPassword(stored: string, key: Buffer | null): string {
  if (!isEncryptedAccountPassword(stored)) return stored;
  if (!key) throw new AccountPasswordDecryptError("Falta ACCOUNTS_SECRETS_KEY para descifrar");
  try {
    const [iv, tag, data] = stored.slice(ACCOUNT_PASSWORD_PREFIX.length).split(".");
    if (!iv || !tag || data === undefined) throw new Error("formato");
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    throw new AccountPasswordDecryptError("No se pudo descifrar la contraseña");
  }
}

/**
 * Valor a guardar para una contraseña nueva: cifrado si hay clave. Sin clave se guarda
 * en texto plano (para no frenar el trabajo) y se deja un aviso sin datos en el log.
 */
export function sealAccountPassword(
  plain: string,
  key: Buffer | null,
  warn: (message: string) => void = console.warn,
): string {
  if (!key) {
    warn("[cuentas] ACCOUNTS_SECRETS_KEY no está configurada: la contraseña se guardó sin cifrar.");
    return plain;
  }
  return encryptAccountPassword(plain, key);
}

/**
 * Referencia opaca a una contraseña guardada. Viaja al navegador en lugar del valor:
 * sirve para pedirla al servidor o para conservarla al guardar sin reenviarla.
 * Depende de la cuenta y del valor guardado (con cifrado, cambia en cada guardado nuevo).
 */
export function accountPasswordRef(accountId: string, stored: string): string {
  return createHash("sha256")
    .update(`cuentas:${accountId}:${stored}`)
    .digest("base64url")
    .slice(0, 22);
}
