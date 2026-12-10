import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { generateResetToken, hashResetToken, RESET_TOKEN_TTL_MINUTES } from "./password-reset-token";

/** La tabla llega con la migración 0085. Sin ella, solo la recuperación falla. */
export class PasswordResetUnavailableError extends Error {
  constructor() {
    super("Falta aplicar la migración 0085 (password_reset_tokens).");
    this.name = "PasswordResetUnavailableError";
  }
}

function isMissingTable(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "42P01" || e?.cause?.code === "42P01";
}

async function guard<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (isMissingTable(error)) throw new PasswordResetUnavailableError();
    throw error;
  }
}

/** Consulta barata para saber si la tabla existe, igual para todos los correos. */
export async function passwordResetStoreReady(): Promise<boolean> {
  try {
    await getDb().execute(sql`SELECT 1 FROM password_reset_tokens LIMIT 0`);
    return true;
  } catch (error) {
    if (isMissingTable(error)) return false;
    throw error;
  }
}

/** Crea un enlace nuevo y anula los anteriores sin usar de esa cuenta. Devuelve el token en claro. */
export async function createPasswordResetToken(userId: string): Promise<string> {
  const token = generateResetToken();
  await guard(() => getDb().execute(sql`
    WITH cleared AS (
      DELETE FROM password_reset_tokens WHERE user_id = ${userId}::uuid AND (used_at IS NULL OR created_at < now() - interval '1 day')
    )
    INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
    VALUES (${userId}::uuid, ${hashResetToken(token)}, now() + make_interval(mins => ${RESET_TOKEN_TTL_MINUTES}))`));
  return token;
}

/** Datos del enlace si sigue vigente. No lo consume: el correo puede abrirse por un antivirus. */
export async function findValidPasswordReset(token: string): Promise<{ userId: string } | null> {
  const result = await guard(() => getDb().execute(sql`
    SELECT user_id FROM password_reset_tokens
    WHERE token_hash = ${hashResetToken(token)} AND used_at IS NULL AND expires_at > now()
    LIMIT 1`));
  const row = result.rows[0] as { user_id?: string } | undefined;
  return row?.user_id ? { userId: row.user_id } : null;
}

/**
 * Usa el enlace y cambia la contraseña en una sola sentencia. Sube la versión de
 * acceso: todas las sesiones abiertas de esa cuenta se cierran.
 */
export async function consumePasswordReset(token: string, passwordHash: string): Promise<{ userId: string } | null> {
  const tokenHash = hashResetToken(token);
  const result = await guard(() => getDb().execute(sql`
    WITH used AS (
      UPDATE password_reset_tokens SET used_at = now()
      WHERE token_hash = ${tokenHash} AND used_at IS NULL AND expires_at > now()
      RETURNING user_id
    ), others AS (
      DELETE FROM password_reset_tokens t USING used
      WHERE t.user_id = used.user_id AND t.token_hash <> ${tokenHash} AND t.used_at IS NULL
    )
    UPDATE users u SET password_hash = ${passwordHash}, access_version = u.access_version + 1, updated_at = now()
    FROM used WHERE u.id = used.user_id
    RETURNING u.id`));
  const row = result.rows[0] as { id?: string } | undefined;
  return row?.id ? { userId: row.id } : null;
}
