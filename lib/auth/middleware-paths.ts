import { NO_ACCESS_PARAM, NO_ACCESS_VALUE } from "./auth-messages";

/** Pantallas de ingreso: con sesión válida se sale de acá al panel. */
export const AUTH_PATHS: readonly string[] = ["/login", "/register"];

/** Recuperar contraseña: se abre con o sin sesión (el enlace del correo puede abrirse logueado). */
const RECOVERY_PATHS: readonly string[] = ["/recuperar", "/recuperar/nueva"];

export function isAuthPath(pathname: string): boolean {
  return AUTH_PATHS.includes(pathname);
}

export function isRecoveryPath(pathname: string): boolean {
  return RECOVERY_PATHS.includes(pathname);
}

type RequestLike = { method: string; headers: Pick<Headers, "get" | "has"> };

/**
 * ¿Hay que preguntarle a la base si la sesión sigue vigente antes de seguir?
 * `getSession` ya invalida sesiones viejas en cada página y acción, así que el
 * pedido extra del middleware queda solo para:
 * - las pantallas de ingreso: sin esto, una sesión dada de baja rebota entre
 *   /login (que la ve válida por el JWT) y el panel (que la rechaza);
 * - cargas completas de documento (F5, enlace nuevo), para borrar la cookie vieja.
 * No se hace en prefetches, acciones del servidor ni navegaciones del cliente (RSC).
 */
export function shouldCheckSessionFreshness(pathname: string, request: RequestLike): boolean {
  if (isAuthPath(pathname)) return true;
  if (request.method !== "GET") return false;
  if (request.headers.get("next-router-prefetch") === "1") return false;
  if (request.headers.has("next-action")) return false;
  if (request.headers.get("rsc") === "1") return false;
  return true;
}

/** Destino de una redirección por falta de permiso, con el aviso para el toast. */
export function noAccessRedirectPath(target: string): string {
  const url = new URL(target, "https://alministerio.local");
  url.searchParams.set(NO_ACCESS_PARAM, NO_ACCESS_VALUE);
  return `${url.pathname}${url.search}`;
}
