import { canManageAreaCatalog } from "./catalog";

export function catalogNavItem(roleSlug: string): { href: "/organizacion"; label: "Áreas" } | null {
  if (!canManageAreaCatalog(roleSlug)) return null;
  return { href: "/organizacion", label: "Áreas" };
}

export function insertCatalogNav<T extends { href: string }>(items: T[], catalog: T | null): T[] {
  if (!catalog) return items;
  const index = items.findIndex((item) => item.href.startsWith("/pagina"));
  if (index === -1) return [...items, catalog];
  return [...items.slice(0, index), catalog, ...items.slice(index)];
}
