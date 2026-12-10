import { canManageAreaContent, canViewTramites, defaultSessionPath, effectiveAreaSlug, type AreaAccessSession } from "@/lib/auth/area-access";
import type { PermissionKey } from "@/lib/auth/permissions-catalog";
import { hasPermission } from "@/lib/auth/permissions";
import type { SessionPayload } from "@/lib/auth/session";
import { canAccessAcreditacion, canAccessGestiones, canAccessTramites } from "@/lib/auth/roles";
import { isPaginaWebPath, parsePaginaSection } from "@/lib/pagina-web";
import { areaSubmissionsPathSlug, canViewAreaSubmissions } from "@/lib/area-submissions-access";

function stripPathQuery(pathname: string): string {
  const raw = pathname.split("?")[0] || "/";
  return raw === "" ? "/" : raw;
}

/**
 * Prefijos ordenados (más específico primero). El primer match define el permiso de ruta.
 */
const ROUTE_PREFIX_PERMISSIONS: { prefix: string; permission: PermissionKey }[] =
  [
    { prefix: "/accounts/new", permission: "route.accounts_new" },
    { prefix: "/accounts/tabla", permission: "route.accounts_tabla" },
    { prefix: "/accounts", permission: "route.accounts" },
    { prefix: "/mensajes/conexion", permission: "meta.connect" },
    { prefix: "/mensajes", permission: "route.messages" },
    { prefix: "/difusion", permission: "route.difusion" },
    { prefix: "/al-calendario", permission: "route.al_calendario" },
    { prefix: "/settings", permission: "route.settings" },
    { prefix: "/areas", permission: "route.areas" },
    { prefix: "/gestiones", permission: "route.gestiones" },
    { prefix: "/tramites", permission: "route.tramites" },
    { prefix: "/acreditacion", permission: "route.acreditacion" },
    { prefix: "/users", permission: "route.users" },
    { prefix: "/avisos", permission: "route.users" },
  ];

export function pathRequiresPermission(pathname: string): PermissionKey | null {
  const p = stripPathQuery(pathname);
  if (p === "/" || p === "") return "route.home";
  for (const { prefix, permission } of ROUTE_PREFIX_PERMISSIONS) {
    if (p === prefix || p.startsWith(`${prefix}/`)) return permission;
  }
  return null;
}

function sessionOpensPagina(session: AreaAccessSession): boolean {
  if (session.roleSlug === "admin" || session.roleSlug === "redes_sistemas") return true;
  if (session.roleSlug !== "area" && session.roleSlug !== "general") return false;
  return session.areaMemberships.some((membership) => effectiveAreaSlug(membership.areaSlug) === membership.areaSlug);
}

function sessionOpensPaginaSection(session: SessionPayload, section: string): boolean {
  if (!sessionOpensPagina(session)) return false;
  if (section === "tramites") return canViewTramites(session);
  if (section === "destacados") return canAccessGestiones(session) || (session.roleSlug === "area" && session.areaMemberships.some((membership) => membership.canManageContent === true));
  if (section === "preguntas-frecuentes") return session.roleSlug === "admin" || session.roleSlug === "redes_sistemas" || (session.roleSlug === "area" && session.areaMemberships.some((membership) => membership.canManageContent === true));
  if (section === "programas") return canAccessAcreditacion(session);
  return false;
}

/** Edge gate: the catalog lives in Postgres, which this runtime cannot query. */
function edgeCanAccessArea(session: AreaAccessSession, slug: string): boolean {
  if (session.roleSlug === "admin" || session.roleSlug === "redes_sistemas") return effectiveAreaSlug(slug) === slug;
  if (session.roleSlug !== "area" && session.roleSlug !== "general") return false;
  return session.areaMemberships.some((membership) => membership.areaSlug === slug);
}

export function sessionMayAccessPath(
  session: SessionPayload | null,
  pathname: string,
): boolean {
  if (!session) return false;
  const path = stripPathQuery(pathname);
  // Excepción a Página Web: consulta de solicitudes de las áreas asignadas.
  const submissionsArea = areaSubmissionsPathSlug(path);
  if (submissionsArea !== null) return hasPermission(session, "route.areas") && canViewAreaSubmissions(session, submissionsArea);
  if (isPaginaWebPath(path) && session.roleSlug !== "admin") return false;
  if(path==="/sedes")return session.roleSlug==="admin";
  if (path === "/pagina" || path === "/pagina/sede") return sessionOpensPagina(session);
  if (path.startsWith("/pagina/")) {
    const section = parsePaginaSection(path.split("/")[2]);
    if (section === "sede") return sessionOpensPagina(session);
    return Boolean(section && sessionOpensPaginaSection(session, section));
  }
  if (path === "/areas") return hasPermission(session, "route.areas");
  if (path.startsWith("/areas/")) {
    const parts=path.split('/').filter(Boolean);
    if(!hasPermission(session,'route.areas'))return false;
    if(parts[2]==='sede')return parts.length===3;
    if(!edgeCanAccessArea(session,parts[1]??""))return false;
    if(parts.length===2)return true;
    if(['contenido','destacados','preguntas-frecuentes'].includes(parts[2]))return parts.length===3&&canManageAreaContent(session,parts[1]);
    if(parts[2]==='tramites')return parts.length===3||parts.length===4;
    if(parts[2]==='solicitudes')return parts.length===4;
    return false;
  }
  if(path==="/tramites/nuevo")return canAccessTramites(session);
  if (path === "/tramites" || /^\/tramites\/[^/]+$/.test(path)) return canViewTramites(session);
  if (path === "/organizacion" || path.startsWith("/organizacion/")) {
    return hasPermission(session, "areas.manage");
  }
  const req = pathRequiresPermission(pathname);
  if (!req) return session.roleSlug === "admin";
  return hasPermission(session, req);
}

/** Acepta destinos locales y comprueba autorización después de iniciar sesión. */
export function safeSessionNextPath(session: SessionPayload, raw: unknown): string {
  const fallback = defaultSessionPath(session);
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//") || /[\\\u0000-\u001f]/.test(raw)) return fallback;
  try {
    const decoded = decodeURIComponent(raw);
    if (decoded.startsWith("//") || /[\\\u0000-\u001f]/.test(decoded)) return fallback;
    const url = new URL(raw, "https://alministerio.local");
    if (url.origin !== "https://alministerio.local" || ["/login", "/register"].includes(url.pathname) || !sessionMayAccessPath(session, url.pathname)) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return fallback; }
}
