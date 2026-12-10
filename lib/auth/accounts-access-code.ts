import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { isDemoMode } from "@/lib/demo/mode";

/** Intentos fallidos permitidos por usuario dentro de la ventana. */
export const ACCOUNTS_CODE_MAX_FAILURES = 5;
const WINDOW_MINUTES = 15;

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/** Código del modo demo: se muestra en pantalla y no abre nada real. */
export const DEMO_ACCOUNTS_ACCESS_CODE = "demo";

function expectedCode(): string | undefined {
  return isDemoMode() ? DEMO_ACCOUNTS_ACCESS_CODE : process.env.ACCOUNTS_ACCESS_CODE?.trim();
}

/** El código vive en la variable de entorno ACCOUNTS_ACCESS_CODE, nunca en el repo. */
export function accountsAccessCodeConfigured(): boolean {
  return Boolean(expectedCode());
}

export function accountsAccessCodeMatches(input: string): boolean {
  const expected = expectedCode();
  if (!expected) return false;
  return timingSafeEqual(digest(input.trim()), digest(expected));
}

function limitKey(userId: string): string {
  return `accounts-gate:${userId}`;
}

/**
 * Reserva un intento antes de comparar el código. Devuelve false si el usuario
 * ya agotó los intentos de la ventana. Usa la misma tabla de límites que los
 * envíos del sitio, con una clave propia.
 */
export async function reserveAccountsCodeAttempt(userId: string): Promise<boolean> {
  const result = await getDb().execute(sql`
    INSERT INTO site_submission_rate_limits AS limits (key, window_start, count)
    VALUES (${limitKey(userId)}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      window_start = CASE WHEN limits.window_start <= now() - make_interval(mins => ${WINDOW_MINUTES}) THEN now() ELSE limits.window_start END,
      count = CASE WHEN limits.window_start <= now() - make_interval(mins => ${WINDOW_MINUTES}) THEN 1 ELSE limits.count + 1 END
    WHERE limits.window_start <= now() - make_interval(mins => ${WINDOW_MINUTES})
      OR limits.count < ${ACCOUNTS_CODE_MAX_FAILURES}
    RETURNING count`);
  return result.rows.length > 0;
}

/** Con el código correcto, los intentos fallidos anteriores dejan de contar. */
export async function clearAccountsCodeAttempts(userId: string): Promise<void> {
  await getDb().execute(sql`DELETE FROM site_submission_rate_limits WHERE key = ${limitKey(userId)}`);
}
