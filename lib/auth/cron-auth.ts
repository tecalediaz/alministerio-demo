import { secretsMatch } from "./secret-compare";

/**
 * El cron externo (cron-job.org) puede estar configurado con cualquiera de las
 * cabeceras que documenta `.env.example`: `Authorization: Bearer <secreto>` o
 * `x-cron-secret`. Se aceptan las mismas que antes para no cortar los avisos,
 * pero todas se comparan en tiempo constante.
 */
export function cronRequestAuthorized(headers: Headers, secret: string | null | undefined): boolean {
  const expected = secret?.trim();
  if (!expected) return false;

  const candidates: string[] = [];
  const authorization = headers.get("authorization")?.trim();
  if (authorization) {
    const bearer = /^Bearer\s+(.+)$/i.exec(authorization);
    candidates.push(bearer ? bearer[1].trim() : authorization);
  }
  for (const name of ["x-cron-secret", "cron-secret", "cron_secret"]) {
    const value = headers.get(name)?.trim();
    if (value) candidates.push(value);
  }

  let ok = false;
  for (const candidate of candidates) {
    // Sin cortocircuito: se comparan todas las cabeceras presentes.
    ok = secretsMatch(candidate, expected) || ok;
  }
  return ok;
}
