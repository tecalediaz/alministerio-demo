import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { AUTH_LIMITS, type AuthLimitName } from "./rate-limit-keys";

/**
 * Reserva un intento antes de hacer el trabajo. Devuelve false si la clave ya
 * agotó los intentos de la ventana. Usa la tabla de límites de los envíos del
 * sitio con claves propias (`auth:*`), como el código de Cuentas.
 */
export async function reserveAuthAttempt(name: AuthLimitName, key: string): Promise<boolean> {
  const { max, windowMinutes } = AUTH_LIMITS[name];
  const result = await getDb().execute(sql`
    INSERT INTO site_submission_rate_limits AS limits (key, window_start, count)
    VALUES (${key}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      window_start = CASE WHEN limits.window_start <= now() - make_interval(mins => ${windowMinutes}) THEN now() ELSE limits.window_start END,
      count = CASE WHEN limits.window_start <= now() - make_interval(mins => ${windowMinutes}) THEN 1 ELSE limits.count + 1 END
    WHERE limits.window_start <= now() - make_interval(mins => ${windowMinutes})
      OR limits.count < ${max}
    RETURNING count`);
  return result.rows.length > 0;
}

/** Con el ingreso correcto, los intentos fallidos de ese correo dejan de contar. */
export async function clearAuthAttempts(key: string): Promise<void> {
  await getDb().execute(sql`DELETE FROM site_submission_rate_limits WHERE key = ${key}`);
}
