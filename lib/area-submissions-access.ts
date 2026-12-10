import { effectiveAreaSlug, type AreaAccessSession } from "./auth/area-access";

/**
 * Consulta de solicitudes de un área (lista, detalle y CSV), sin editar trámites ni el sitio.
 *
 * Es la excepción a "Página Web solo para Administración":
 * - Administración ve las de todas las áreas.
 * - Responsables de área (`area`) y Comunicación (`general`) ven solo las de las áreas que
 *   tienen asignadas, con o sin permiso de gestionar contenido. Es la misma regla que ya
 *   aplicaba el permiso "Áreas" (`route.areas`: "Consultar las solicitudes de las áreas asignadas").
 * - Redes y sistemas no: Página Web y sus datos personales quedan en Administración.
 *
 * Sin `areas` (por ejemplo en el middleware, que no lee la base) solo valida la forma del slug.
 */
export function canViewAreaSubmissions(
  session: AreaAccessSession | null | undefined,
  slug: string,
  areas?: readonly { slug: string }[],
): boolean {
  if (!session || effectiveAreaSlug(slug) !== slug) return false;
  if (areas && !areas.some((area) => area.slug === slug)) return false;
  if (session.roleSlug === "admin") return true;
  if (session.roleSlug !== "area" && session.roleSlug !== "general") return false;
  return session.areaMemberships.some((membership) => membership.areaSlug === slug);
}

/** `/areas/{slug}/solicitudes` y `/areas/{slug}/solicitudes/{id}`: devuelve el slug o null. */
export function areaSubmissionsPathSlug(pathname: string): string | null {
  const match = /^\/areas\/([^/]+)\/solicitudes(?:\/[^/]+)?\/?$/.exec(pathname.split("?")[0] ?? "");
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

export function areaSubmissionsHref(slug: string, submissionId?: string): string {
  const base = `/areas/${encodeURIComponent(slug)}/solicitudes`;
  return submissionId ? `${base}/${encodeURIComponent(submissionId)}` : base;
}
