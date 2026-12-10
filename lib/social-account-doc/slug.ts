const RESERVED = new Set(["new", "portfolio", "tabla", "acceso"]);

/**
 * Genera slug URL-seguro en minúsculas (kebab).
 */
export function slugifyAccountName(name: string): string {
  const s = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "cuenta";
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED.has(slug.toLowerCase());
}

/**
 * Si el slug está reservado o ya existe, agrega sufijo numérico.
 */
export function ensureNonReservedSlug(
  base: string,
  isTaken: (s: string) => boolean,
): string {
  const baseSlug = slugifyAccountName(base) || "cuenta";
  for (let n = 0; n < 1000; n++) {
    const s = n === 0 ? baseSlug : `${baseSlug}-${n}`;
    if (!isReservedSlug(s) && !isTaken(s)) return s;
  }
  return `${baseSlug}-${Date.now()}`;
}
