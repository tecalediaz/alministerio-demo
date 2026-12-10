import { cache } from "react";
import { SignJWT } from "jose";
import { cookies } from "next/headers";
import type { AreaMembership } from "./area-access";
import {
  getSecretKey,
  SESSION_COOKIE,
  verifySessionToken,
} from "./session-edge";

export { SESSION_COOKIE, verifySessionToken };

const COOKIE = SESSION_COOKIE;

/** Días por defecto que permanece válida la sesión (cookie + JWT). Antes: 30. `SESSION_MAX_AGE_DAYS` la cambia. */
const DEFAULT_SESSION_DAYS = 14;
const MAX_SESSION_DAYS = 365;

function readSessionTtlSeconds(): number {
  const raw = process.env.SESSION_MAX_AGE_DAYS?.trim();
  if (!raw) return DEFAULT_SESSION_DAYS * 24 * 60 * 60;
  const days = Number.parseInt(raw, 10);
  if (!Number.isFinite(days) || days < 1) return DEFAULT_SESSION_DAYS * 24 * 60 * 60;
  const clamped = Math.min(days, MAX_SESSION_DAYS);
  return clamped * 24 * 60 * 60;
}

const TTL = readSessionTtlSeconds();

export type SessionPayload = {
  sub: string;
  email: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  permissions: string[];
  permissionsVersion: number;
  areaMemberships: AreaMembership[];
  accessVersion: number;
};

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    roleId: payload.roleId,
    roleSlug: payload.roleSlug,
    roleName: payload.roleName,
    permissions: payload.permissions,
    permV: payload.permissionsVersion,
    areaMemberships: payload.areaMemberships,
    accessV: payload.accessVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${TTL}s`)
    .sign(getSecretKey());
}

async function readSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const payload = await verifySessionToken(token);
  if (!payload) return null;
  if (await shouldInvalidateSessionCookie(payload)) {
    // No borrar cookies aquí: RSC no puede modificarlas. El middleware
    // invalida la sesión y limpia la cookie en la siguiente navegación.
    return null;
  }
  return payload;
}

/** El layout y la página piden la sesión en el mismo request. Una sola verificación. */
export const getSession = cache(readSession);

export async function setSessionCookie(token: string): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

// Evitar dependencia circular: import dinámico del validador
let invalidateFn:
  | ((p: SessionPayload) => Promise<boolean>)
  | undefined;

async function shouldInvalidateSessionCookie(
  payload: SessionPayload,
): Promise<boolean> {
  if (!invalidateFn) {
    const mod = await import("@/lib/auth/validate-session-role");
    invalidateFn = mod.shouldInvalidateSessionCookie;
  }
  return invalidateFn(payload);
}
