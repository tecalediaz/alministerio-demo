import { createHash } from "node:crypto";

/** Límites de intentos de las pantallas de acceso. Ventana en minutos. */
export const AUTH_LIMITS = {
  loginEmail: { max: 8, windowMinutes: 15 },
  loginIp: { max: 40, windowMinutes: 15 },
  registerIp: { max: 10, windowMinutes: 60 },
  resetEmail: { max: 3, windowMinutes: 60 },
  resetIp: { max: 10, windowMinutes: 60 },
} as const;

export type AuthLimitName = keyof typeof AUTH_LIMITS;

/** El correo no se guarda en claro en la tabla de límites. */
function shortHash(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex").slice(0, 32);
}

export function emailLimitKey(kind: "login" | "reset", email: string): string {
  return `auth:${kind}:email:${shortHash(email.trim().toLowerCase())}`;
}

export function ipLimitKey(kind: "login" | "register" | "reset", ip: string): string {
  return `auth:${kind}:ip:${shortHash(ip)}`;
}

/**
 * IP del cliente. En Vercel `x-forwarded-for` la escribe la plataforma (el primer
 * valor es el cliente). Sin cabecera, todos comparten la clave "unknown".
 */
export function clientIpFromHeaders(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded.slice(0, 64);
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
  return "unknown";
}
