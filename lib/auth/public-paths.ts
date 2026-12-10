/** Ruta interna de la portada: quien entra a "/" sin sesión la ve sin que cambie la dirección. */
export const PUBLIC_HOME_PATH = "/portada";

const PUBLIC_PATHS: readonly string[] = [PUBLIC_HOME_PATH, "/privacidad"];

/** Páginas que se abren sin iniciar sesión. Coincidencia exacta: no abre subrutas. */
export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.includes(pathname);
}

/** Sin sesión, la raíz muestra la portada; con sesión sigue siendo el inicio del panel. */
export function publicRewriteFor(pathname: string, hasSession: boolean): string | null {
  return pathname === "/" && !hasSession ? PUBLIC_HOME_PATH : null;
}
