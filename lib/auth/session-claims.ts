import { effectiveAreaSlug, type AreaMembership } from "./area-access";
import { normalizeAppRole } from "./permissions-catalog";
import type { SessionPayload } from "./session";

export function parseSessionClaims(payload: Record<string, unknown>): SessionPayload | null {
  const { sub, email, roleId, roleName, permV, accessV, areaMemberships, permissions } = payload;
  const roleSlug = typeof payload.roleSlug === "string" ? normalizeAppRole(payload.roleSlug) : null;
  if (![sub, email, roleId, roleName].every((value) => typeof value === "string" && value.length > 0) || !roleSlug ||
    !Number.isSafeInteger(permV) || !Number.isSafeInteger(accessV) || Number(accessV) < 1 ||
    !Array.isArray(permissions) || permissions.some((permission) => typeof permission !== "string") || !Array.isArray(areaMemberships)) return null;
  const memberships: AreaMembership[] = [];
  for (const value of areaMemberships) {
    if (!value || typeof value !== "object") return null;
    const { areaSlug, canManageTramites, canManageContent } = value as Record<string, unknown>;
    if (canManageContent !== undefined && typeof canManageContent !== "boolean") return null;
    if (typeof areaSlug !== "string" || effectiveAreaSlug(areaSlug) !== areaSlug || typeof canManageTramites !== "boolean" || memberships.some((membership) => membership.areaSlug === areaSlug)) return null;
    memberships.push({ areaSlug, canManageTramites, canManageContent: canManageContent === true });
  }
  if (roleSlug === "area" && !memberships.length) return null;
  return { sub: sub as string, email: email as string, roleId: roleId as string, roleName: roleName as string, roleSlug,
    permissions: permissions as string[], permissionsVersion: Number(permV), accessVersion: Number(accessV), areaMemberships: memberships };
}
