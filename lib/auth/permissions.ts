import type { PermissionKey } from "@/lib/auth/permissions-catalog";

/** Subconjunto mínimo para comprobar permisos (JWT / RSC). */
export type SessionLike = {
  permissions: string[];
};

export function hasPermission(
  session: SessionLike | null | undefined,
  key: PermissionKey,
): boolean {
  if (!session?.permissions?.length) return false;
  return session.permissions.includes(key);
}

export function hasAnyPermission(
  session: SessionLike | null | undefined,
  keys: PermissionKey[],
): boolean {
  if (!keys.length) return true;
  return keys.some((k) => hasPermission(session, k));
}

export function hasAllPermissions(
  session: SessionLike | null | undefined,
  keys: PermissionKey[],
): boolean {
  return keys.every((k) => hasPermission(session, k));
}
