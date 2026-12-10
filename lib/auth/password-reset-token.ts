import { createHash, randomBytes } from "node:crypto";

/** El enlace de recuperación vence a la hora. */
export const RESET_TOKEN_TTL_MINUTES = 60;

/** Ruta de la pantalla donde se elige la contraseña nueva. */
export const RESET_PASSWORD_PATH = "/recuperar/nueva";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** 32 bytes al azar en base64url (43 caracteres). Solo viaja en el correo. */
export function generateResetToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isWellFormedResetToken(token: unknown): token is string {
  return typeof token === "string" && TOKEN_PATTERN.test(token);
}

/** En la base se guarda solo el hash: quien lea la tabla no puede usar los enlaces. */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function buildResetUrl(appUrl: string, token: string): string {
  const url = new URL(RESET_PASSWORD_PATH, appUrl);
  url.searchParams.set("token", token);
  return url.toString();
}
