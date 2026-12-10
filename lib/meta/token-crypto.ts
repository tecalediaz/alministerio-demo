import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = "v1";
const IV_BYTES = 12;

function keyBuffer(keyBase64: string): Buffer {
  const key = Buffer.from(keyBase64, "base64");
  if (key.length !== 32) throw new Error("META_TOKEN_KEY debe ser base64 de 32 bytes");
  return key;
}

export function encryptSecret(plain: string, keyBase64: string): string {
  const key = keyBuffer(keyBase64);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptSecret(blob: string, keyBase64: string): string {
  const key = keyBuffer(keyBase64);
  try {
    const [version, iv, tag, data] = blob.split(".");
    if (version !== VERSION || !iv || !tag || data === undefined) throw new Error("formato");
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    throw new Error("No se pudo descifrar el token");
  }
}

export function tokenKeyFromEnv(): string {
  const key = process.env.META_TOKEN_KEY;
  if (!key) throw new Error("Falta configurar META_TOKEN_KEY");
  return key;
}
