import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users, userAreaMemberships } from "@/db/schema";
import {
  APP_PERMISSIONS_EPOCH,
  type AppUserRoleSlug,
  type PermissionKey,
  displayNameForAppRole,
  normalizeAppRole,
  SEED_ROLE_PERMISSIONS,
  SYSTEM_ROLE_IDS,
} from "@/lib/auth/permissions-catalog";
import type { SessionPayload } from "@/lib/auth/session";
import { effectiveAreaSlug } from "./area-access";

function permissionsForAppRole(slug: AppUserRoleSlug): PermissionKey[] {
  return [...SEED_ROLE_PERMISSIONS[slug]];
}

export async function loadSessionPayloadForUserId(
  userId: string,
): Promise<SessionPayload | null> {
  const db = getDb();
  const [row] = await db
    .select({
      sub: users.id,
      email: users.email,
      appRole: users.appRole,
      registrationStatus: users.registrationStatus,
      accessVersion: users.accessVersion,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return null;
  if (row.registrationStatus !== "approved") return null;

  const stableSlug = normalizeAppRole(String(row.appRole));
  if (!stableSlug) return null;
  const memberships = await db.select({ areaSlug: userAreaMemberships.areaSlug, canManageTramites: userAreaMemberships.canManageTramites, canManageContent: userAreaMemberships.canManageContent })
    .from(userAreaMemberships).where(eq(userAreaMemberships.userId, userId));
  const areaMemberships = memberships.filter((membership) => effectiveAreaSlug(membership.areaSlug) === membership.areaSlug);
  if (stableSlug === "area" && !areaMemberships.length) return null;
  const permissions = permissionsForAppRole(stableSlug).map((k) => k as string);

  return {
    sub: row.sub,
    email: row.email,
    roleId: SYSTEM_ROLE_IDS[stableSlug],
    roleSlug: stableSlug,
    roleName: displayNameForAppRole(stableSlug),
    permissions,
    permissionsVersion: APP_PERMISSIONS_EPOCH,
    areaMemberships,
    accessVersion: row.accessVersion,
  };
}
