import bcrypt from "bcryptjs";

const ROUNDS = 12;

export { PASSWORD_MIN_LENGTH } from "./password-rules";

/**
 * Hash de una clave aleatoria que nadie conoce, con el mismo costo que los reales.
 * Si el correo no existe, se compara contra este para que la respuesta tarde lo mismo.
 */
const DUMMY_HASH = "$2b$12$FAWEzIN5DHzQQ12UJ3R1GuAu3J5L9y5JTL4QSjXvnJb2rV7wp4Ky6";

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/** Compara siempre, exista o no el usuario. Sin hash, devuelve false después de gastar el mismo tiempo. */
export async function verifyPasswordOrDummy(
  plain: string,
  hash: string | null | undefined,
): Promise<boolean> {
  const ok = await bcrypt.compare(plain, hash || DUMMY_HASH);
  return Boolean(hash) && ok;
}
