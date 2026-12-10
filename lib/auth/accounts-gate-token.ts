import { SignJWT, jwtVerify } from "jose";
import { isDemoMode } from "@/lib/demo/mode";

export const ACCOUNTS_GATE_COOKIE = "sh_accounts_gate";
/** Un solo uso: permite el redirect justo después de ingresar el código. */
export const ACCOUNTS_JUST_UNLOCKED_COOKIE = "sh_accounts_just_unlocked";
export const ACCOUNTS_JUST_UNLOCKED_TTL_SECONDS = 45;

/** Código extra para entrar a Cuentas fuera de la demo. Sin la variable, Cuentas no se abre. */
const ACCOUNTS_ACCESS_CODE = process.env.ACCOUNTS_ACCESS_CODE?.trim() ?? "";

/** Código del modo demo: se muestra en pantalla y no abre nada real. */
export const DEMO_ACCOUNTS_ACCESS_CODE = "demo";

/** Tope si dejan la pestaña abierta en Cuentas. Al salir se borra igual. */
export const ACCOUNTS_GATE_TTL_SECONDS = 12 * 60 * 60;

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export function accountsAccessCodeMatches(input: string): boolean {
  const a = input.trim();
  const b = isDemoMode() ? DEMO_ACCOUNTS_ACCESS_CODE : ACCOUNTS_ACCESS_CODE;
  if (!b || a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) {
    out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return out === 0;
}

export async function signAccountsGateToken(userId: string): Promise<string> {
  return new SignJWT({ purpose: "accounts" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${ACCOUNTS_GATE_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyAccountsGateToken(
  token: string,
  userId: string,
): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload.sub === userId && payload.purpose === "accounts";
  } catch {
    return false;
  }
}

export function isAccountsUnlockPath(pathname: string): boolean {
  return pathname === "/accounts/acceso";
}

/**
 * Navegación interna de Next (Link, prefetch, server action).
 * Un F5, nueva pestaña o pegar la URL no traen estos headers.
 */
export function isAccountsClientNavigation(request: {
  method: string;
  headers: Headers;
}): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return true;
  const headers = request.headers;
  if (headers.get("rsc") === "1") return true;
  if (headers.has("next-router-state-tree")) return true;
  if (headers.get("next-router-prefetch") === "1") return true;
  if (headers.has("next-action")) return true;
  return false;
}

export function isAccountsSectionPath(pathname: string): boolean {
  return pathname === "/accounts" || pathname.startsWith("/accounts/");
}

/** Evita open redirect: solo rutas internas de Cuentas. */
export function safeAccountsNextPath(raw: unknown): string {
  if (typeof raw !== "string") return "/accounts";
  const path = raw.trim();
  if (!path.startsWith("/accounts")) return "/accounts";
  if (path.startsWith("//") || path.includes("://")) return "/accounts";
  if (path === "/accounts/acceso" || path.startsWith("/accounts/acceso?")) {
    return "/accounts";
  }
  return path.split("#")[0] ?? "/accounts";
}
