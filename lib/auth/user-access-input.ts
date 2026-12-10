import { normalizeAppRole, type AppUserRoleSlug } from "./permissions-catalog";
import { effectiveAreaSlug, type AreaMembership } from "./area-access";

export type UserAccessInput = { ok: true; appRole: AppUserRoleSlug; areaMemberships: AreaMembership[] } | { ok: false; error: string };

export function parseUserAccess(formData: FormData): UserAccessInput {
  const appRole = normalizeAppRole(String(formData.get("appRole") ?? ""));
  if (!appRole) return { ok: false, error: "Elegí un perfil para la cuenta." };
  const areaSlugs = [...new Set(formData.getAll("areaSlugs").map(String))];
  const trained = [...new Set(formData.getAll("trainedAreaSlugs").map(String))];
  const editors = [...new Set(formData.getAll("contentAreaSlugs").map(String))];
  if (areaSlugs.some((slug) => slug === "general" || effectiveAreaSlug(slug) !== slug)) {
    return { ok: false, error: "Elegí áreas válidas; Todo el ministerio no es una asignación." };
  }
  if (appRole === "area" && !areaSlugs.length) return { ok: false, error: "Asigná al menos un área al responsable." };
  if (trained.some((slug) => !areaSlugs.includes(slug))) return { ok: false, error: "La capacitación debe corresponder a un área asignada." };
  if (editors.some(slug => !areaSlugs.includes(slug)) || (editors.length && appRole !== "area")) return { ok: false, error: "La edición de contenido requiere un responsable y un área asignada." };
  return { ok: true, appRole, areaMemberships: areaSlugs.map((areaSlug) => ({ areaSlug, canManageTramites: appRole === "area" && editors.includes(areaSlug), canManageContent: appRole === "area" && editors.includes(areaSlug) })) };
}
