/** Cuenta registrada que Administración todavía no aprobó. */
export const PENDING_APPROVAL_MESSAGE =
  "Tu cuenta todavía no fue aprobada. La aprueba Administración: cuando la acepten, vas a poder entrar con este correo y contraseña.";

/** Avisos de la pantalla de inicio de sesión según `?aviso=`. */
const LOGIN_NOTICES: Record<string, string> = {
  "contrasena-cambiada": "Cambiaste la contraseña. Entrá con la nueva.",
  "sesiones-cerradas": "Cerraste la sesión en todos los dispositivos.",
};

export function loginNoticeFor(aviso: unknown): string | null {
  return typeof aviso === "string" ? LOGIN_NOTICES[aviso] ?? null : null;
}

/** Parámetro que agrega el middleware al redirigir por falta de permiso. */
export const NO_ACCESS_PARAM = "aviso";
export const NO_ACCESS_VALUE = "sin-acceso";
export const NO_ACCESS_MESSAGE = "No tenés acceso a esa sección.";
