import { jwtVerify } from "jose";
import { parseSessionClaims } from "./session-claims";
import type { SessionPayload } from "./session";

export const SESSION_COOKIE = "sh_session";

export function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

/** Verificación de JWT. Sin acceso a la base: el middleware corre en Edge. */
export async function verifySessionToken(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return parseSessionClaims(payload);
  } catch {
    return null;
  }
}
