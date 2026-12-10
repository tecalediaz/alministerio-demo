import { loadSessionUser } from "./session-user";
import { sessionAccessIsCurrent } from "./session-access-version";
import type { SessionPayload } from "@/lib/auth/session";

/**
 * Devuelve true si la cookie de sesión debe borrarse: usuario inexistente,
 * cuenta pendiente, rol (slug) distinto, o versión lógica de permisos
 * desactualizada respecto al JWT.
 */
export async function shouldInvalidateSessionCookie(
  payload: SessionPayload,
): Promise<boolean> {
  const row = await loadSessionUser(payload.sub);
  return !sessionAccessIsCurrent(payload, row);
}
