import { hasPermission } from "@/lib/auth/permissions";
import type { SessionLike } from "@/lib/auth/permissions";
import { canManageAreaTramites, type AreaAccessSession } from "@/lib/auth/area-access";

/** @deprecated Preferir `session.roleSlug` (`admin` | `general` | `area` | `redes_sistemas`). */
export type Role = "ADMIN" | "GENERAL" | "AREA";

export function canManageUsers(session: SessionLike | null): boolean {
  return hasPermission(session, "users.manage");
}

export function canAccessAlCalendario(session: SessionLike | null): boolean {
  return hasPermission(session, "route.al_calendario");
}

export function canMutateAlCalendario(session: SessionLike | null): boolean {
  return hasPermission(session, "calendario.mutate");
}

export function canAccessGestiones(session: SessionLike | null): boolean {
  return hasPermission(session, "route.gestiones");
}

export function canAccessTramites(session: (SessionLike & AreaAccessSession) | null): boolean {
  return Boolean(session && (hasPermission(session, "route.tramites") || (
    session.roleSlug === "area" && session.areaMemberships.some((membership) => canManageAreaTramites(session, membership.areaSlug))
  )));
}

export function canAccessAcreditacion(session: SessionLike | null): boolean {
  return hasPermission(session, "route.acreditacion");
}

export function canDeletePrograma(session: (SessionLike & { roleSlug?: string }) | null): boolean {
  return session?.roleSlug === "admin" && canAccessAcreditacion(session);
}

export function canManageSocialAccounts(session: SessionLike | null): boolean {
  return hasPermission(session, "accounts.social_manage");
}

export function canAccessPortfoliosArea(session: SessionLike | null): boolean {
  return hasPermission(session, "route.accounts");
}

export function canAccessMessages(session: SessionLike | null): boolean {
  return hasPermission(session, "route.messages");
}

export function canAccessDifusion(session: SessionLike | null): boolean {
  return hasPermission(session, "route.difusion");
}

export function canManageSocialAccountDocs(session: SessionLike | null): boolean {
  return hasPermission(session, "accounts.manage_docs");
}

export function canAccessAccountsDataTable(session: SessionLike | null): boolean {
  return hasPermission(session, "route.accounts_tabla");
}
