import {
  areaDeleteDecision,
  canManageAreaCatalog,
  parseAreaDraft,
  type AreaDraft,
  type AreaWriteState,
  type SedeDraft,
} from "./catalog";
import type { AreaStore } from "./store";

const DENIED_ERROR = "No tenés permiso para gestionar las áreas del sitio.";
const MISSING_AREA_ERROR = "No se encontró el área.";

export async function saveAreaCatalog(
  actor: { roleSlug: string },
  draft: AreaDraft,
  sedes: SedeDraft[],
  deps: {
    store: AreaStore;
    accountIds: ReadonlySet<string>;
    takenSlugs: ReadonlySet<string>;
    existingSlug?: string;
    areaId?: string | null;
    cover?: { url: string | null; key: string | null };
  },
): Promise<AreaWriteState> {
  if (!canManageAreaCatalog(actor.roleSlug)) {
    return { ok: false, error: DENIED_ERROR };
  }

  const parsed = parseAreaDraft(draft, sedes, {
    takenSlugs: deps.takenSlugs,
    existingSlug: deps.existingSlug,
    accountIds: deps.accountIds,
  });
  if (!parsed.ok) {
    return { ok: false, error: parsed.error, errors: parsed.errors };
  }

  let areaId = deps.areaId ?? null;
  if (!areaId && deps.existingSlug) {
    const areas = await deps.store.listAreas();
    areaId = areas.find((area) => area.slug === deps.existingSlug)?.id ?? null;
  }

  const saved = await deps.store.save(areaId, parsed.value, deps.cover);
  return { ok: true, id: saved.id, slug: parsed.value.slug };
}

export async function deleteAreaCatalog(
  actor: { roleSlug: string },
  id: string,
  deps: { store: AreaStore },
): Promise<{ ok: true; coverKey: string | null } | { ok: false; error: string }> {
  if (!canManageAreaCatalog(actor.roleSlug)) {
    return { ok: false, error: DENIED_ERROR };
  }

  const found = await deps.store.getArea(id);
  if (!found) {
    return { ok: false, error: MISSING_AREA_ERROR };
  }

  const counts = await deps.store.countsForSlug(found.area.slug);
  const decision = areaDeleteDecision(counts);
  if (!decision.ok) return decision;

  await deps.store.deleteArea(id);
  // La portada se borra del almacenamiento después, fuera de la base.
  return { ok: true, coverKey: found.area.coverKey };
}
