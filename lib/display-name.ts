/** Primera letra en mayúscula, el resto en minúscula (es-AR). */
export function titleCaseWord(word: string): string {
  const lower = word.toLocaleLowerCase("es-AR");
  const first = lower.charAt(0);
  if (!first) return "";
  return first.toLocaleUpperCase("es-AR") + lower.slice(1);
}

/**
 * Nombre visible: como máximo 2 palabras.
 * Cada una con inicial mayúscula y el resto minúscula.
 * Conserva un espacio al final de la primera palabra para poder escribir la segunda.
 */
export function formatDisplayNameInput(raw: string): string {
  const hasTrailingSpace = /\s$/.test(raw);
  const words = raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(titleCaseWord);
  if (words.length === 1 && hasTrailingSpace) return `${words[0]} `;
  return words.join(" ");
}

export function normalizeDisplayName(
  raw: string | undefined | null,
): string | null {
  if (!raw) return null;
  const formatted = formatDisplayNameInput(raw).trim();
  return formatted || null;
}

/** Iniciales para el avatar: displayName (hasta 2 palabras) o local-part del email. */
export function userInitials(
  displayName: string | null | undefined,
  email: string,
): string {
  const name = displayName?.trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0]!}${parts[1]![0]!}`.toLocaleUpperCase("es-AR");
    }
    return (parts[0] ?? name).slice(0, 2).toLocaleUpperCase("es-AR");
  }
  const local = email.split("@")[0]?.trim() || "?";
  return local.slice(0, 2).toLocaleUpperCase("es-AR");
}
