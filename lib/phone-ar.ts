const AR_PREFIX = "+54";

/** Solo dígitos del número nacional (sin +54). Ej: 91123456789 */
export function digitsOnly(s: string): string {
  return s.replace(/\D/g, "");
}

/**
 * Construye E.164 Argentina (+54 + exactamente 10 dígitos nacionales).
 * Devuelve null si está vacío o inválido.
 */
export function parseArPhoneE164(localDigits: string): string | null {
  const d = digitsOnly(localDigits);
  if (d.length !== 10) return null;
  return `${AR_PREFIX}${d}`;
}

export function isValidArE164(phone: string | null | undefined): boolean {
  if (phone == null || phone === "") return true;
  return /^\+54\d{10,12}$/.test(phone);
}

export function localPartFromE164(phone: string | null | undefined): string {
  if (!phone || !phone.startsWith(AR_PREFIX)) return "";
  return phone.slice(AR_PREFIX.length);
}

/** Texto para mostrar en perfil (solo lectura). */
export function formatArPhoneDisplay(phone: string | null | undefined): string {
  if (!phone || !phone.startsWith(AR_PREFIX)) return "";
  const d = localPartFromE164(phone);
  if (!d) return "";
  return `${AR_PREFIX} ${d}`;
}
