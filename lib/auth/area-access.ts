import { SITE_AREA_OPTIONS } from "@/lib/site-tramites";

export type AreaMembership = { areaSlug: string; canManageTramites: boolean; canManageContent?: boolean };
export type AreaAccessSession = {
  roleSlug: string;
  areaMemberships: AreaMembership[];
};

/** Kept for older tests. Runtime selectors receive the catalog instead. */
export const ASSIGNABLE_AREAS = SITE_AREA_OPTIONS.filter((area) => area.slug !== "general");

const AREA_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function effectiveAreaSlug(slug: string): string | null {
  if (slug === "general") return null;
  return AREA_SLUG_PATTERN.test(slug) ? slug : null;
}

export function canAccessArea(
  session: AreaAccessSession | null | undefined,
  slug: string,
  areas: readonly { slug: string }[],
): boolean {
  if (!session) return false;
  const listed = areas.some((area) => area.slug === slug);
  const privileged = session.roleSlug === "admin" || session.roleSlug === "redes_sistemas";
  if (!listed) return privileged && AREA_SLUG_PATTERN.test(slug);
  if (privileged) return true;
  if (session.roleSlug !== "area" && session.roleSlug !== "general") return false;
  return session.areaMemberships.some((membership) => membership.areaSlug === slug);
}

export function canManageAreaTramites(
  session: AreaAccessSession | null | undefined,
  slug: string,
  areas?: readonly { slug: string }[],
): boolean {
  return canManageAreaContent(session, slug, areas);
}

export function defaultSessionPath(session: AreaAccessSession): string { void session; return "/"; }

export function canManageAreaContent(
  session: AreaAccessSession | null | undefined,
  slug: string,
  areas?: readonly { slug: string }[],
): boolean {
  if (!session || effectiveAreaSlug(slug) !== slug) return false;
  if (areas && !areas.some((area) => area.slug === slug)) return false;
  if (session.roleSlug === "admin" || session.roleSlug === "redes_sistemas") return true;
  return session.roleSlug === "area" && session.areaMemberships.some((membership) => membership.areaSlug === slug && membership.canManageContent === true);
}

export function canManageAreaSede(
  session: AreaAccessSession | null | undefined,
  slug: string,
  areas?: readonly { slug: string }[],
): boolean {
  if (session?.roleSlug !== "admin" || effectiveAreaSlug(slug) !== slug) return false;
  return !areas || areas.some((area) => area.slug === slug);
}

export function canViewTramites(
  session: AreaAccessSession | null | undefined,
  areas?: readonly { slug: string }[],
): boolean {
  if (!session) return false;
  if (["admin", "redes_sistemas"].includes(session.roleSlug)) return true;
  return ["area", "general"].includes(session.roleSlug) && session.areaMemberships.some((membership) => {
    if (effectiveAreaSlug(membership.areaSlug) !== membership.areaSlug) return false;
    return !areas || areas.some((area) => area.slug === membership.areaSlug);
  });
}
