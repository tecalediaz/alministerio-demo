"use server";

import { revalidatePath } from "next/cache";
import { notifyPublicSite } from "@/lib/public-site-revalidate";
import { getDb } from "@/db";
import { deleteAreaCatalog, saveAreaCatalog } from "@/lib/areas/actions-core";
import {
  canManageAreaCatalog,
  parseAreaDraft,
  type AreaDraft,
  type AreaWriteState,
  type SedeDraft,
} from "@/lib/areas/catalog";
import { createAreaStore } from "@/lib/areas/store";
import { getSession } from "@/lib/auth/session";
import { cardImageError } from "@/lib/card-image";
import { deleteObjectR2, putObjectR2, r2Configured } from "@/lib/r2";
import { removeStoredFiles } from "@/lib/tramite-storage";

function field(data: FormData, key: string) {
  return String(data.get(key) ?? "");
}

function readDraft(data: FormData): AreaDraft {
  return {
    name: field(data, "name"),
    kind: field(data, "kind"),
    need: field(data, "need"),
    summary: field(data, "summary"),
    accountId: field(data, "accountId"),
    suggestionSlug: field(data, "suggestionSlug"),
  };
}

function readSedes(data: FormData): SedeDraft[] | { error: string } {
  const raw = field(data, "sedes").trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return { error: "Revisá las sedes." };
    if (parsed.length > 1) return { error: "Solo se puede cargar una sede." };
    return parsed.map((item) => {
      const sede = item as Record<string, unknown>;
      return {
        id: String(sede.id ?? ""),
        name: String(sede.name ?? ""),
        address: String(sede.address ?? ""),
        hours: String(sede.hours ?? ""),
        latitude: String(sede.latitude ?? ""),
        longitude: String(sede.longitude ?? ""),
      };
    });
  } catch {
    return { error: "Revisá las sedes." };
  }
}

function readCoverFile(data: FormData): File | null {
  const value = data.get("cover") ?? data.get("image");
  if (!value || typeof value === "string") return null;
  const file = value as File;
  return file.size > 0 ? file : null;
}

function coverPublicUrl(key: string) {
  const r2 = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "");
  return r2 ? `${r2}/${key}` : key;
}

function refreshCatalog(slug?: string) {
  revalidatePath("/organizacion");
  if (slug) revalidatePath(`/areas/${slug}`);
  notifyPublicSite();
}

export async function saveAreaCatalogAction(
  _previous: AreaWriteState,
  data: FormData,
): Promise<AreaWriteState> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Iniciá sesión para continuar." };

  const store = createAreaStore(getDb());
  const draft = readDraft(data);
  const sedesResult = readSedes(data);
  if ("error" in sedesResult) return { ok: false, error: sedesResult.error };
  const sedes = sedesResult;
  const areaId = field(data, "areaId").trim() || null;

  const [existing, accounts, areas] = await Promise.all([
    areaId ? store.getArea(areaId) : Promise.resolve(null),
    store.listAccountOptions(),
    store.listAreas(),
  ]);
  if (areaId && !existing) return { ok: false, error: "No se encontró el área." };

  const accountIds = new Set(accounts.map((item) => item.id));
  const takenSlugs = new Set(areas.map((item) => item.slug));
  const existingSlug = existing?.area.slug;
  const deps = { store, accountIds, takenSlugs, existingSlug, areaId };

  if (!canManageAreaCatalog(session.roleSlug)) {
    return saveAreaCatalog(session, draft, sedes, deps);
  }

  const file = readCoverFile(data);
  if (file) {
    const invalid = cardImageError({ type: file.type, size: file.size });
    if (invalid) return { ok: false, error: invalid };
    if (!r2Configured()) {
      return { ok: false, error: "Falta configurar el almacenamiento de imágenes (R2)." };
    }
  }

  const parsed = parseAreaDraft(draft, sedes, { accountIds, takenSlugs, existingSlug });
  if (!parsed.ok) {
    return saveAreaCatalog(session, draft, sedes, deps);
  }

  const removeCover = ["1", "true", "on"].includes(field(data, "removeCover").trim().toLowerCase());
  let newKey: string | null = null;
  let cover: { url: string | null; key: string | null } | undefined;
  if (file && existing) {
    newKey = `site-areas/${existing.area.id}/${crypto.randomUUID()}`;
    try {
      await putObjectR2(newKey, Buffer.from(await file.arrayBuffer()), file.type || "application/octet-stream");
    } catch (error) {
      await deleteObjectR2(newKey);
      return { ok: false, error: error instanceof Error ? error.message : "No se pudo subir la imagen." };
    }
    cover = { url: coverPublicUrl(newKey), key: newKey };
  } else if (removeCover) {
    cover = { url: null, key: null };
  }

  let saved: AreaWriteState;
  try {
    saved = await saveAreaCatalog(session, draft, sedes, { ...deps, cover });
  } catch (error) {
    if (newKey) await deleteObjectR2(newKey);
    return { ok: false, error: error instanceof Error ? error.message : "No se pudo guardar el área." };
  }
  if (!saved.ok) {
    if (newKey) await deleteObjectR2(newKey);
    return saved;
  }

  if (file && !existing) {
    newKey = `site-areas/${saved.id}/${crypto.randomUUID()}`;
    try {
      await putObjectR2(newKey, Buffer.from(await file.arrayBuffer()), file.type || "application/octet-stream");
      const withCover = await saveAreaCatalog(session, draft, sedes, {
        ...deps,
        areaId: saved.id,
        existingSlug: saved.slug,
        cover: { url: coverPublicUrl(newKey), key: newKey },
      });
      if (!withCover.ok) {
        await deleteObjectR2(newKey);
        return withCover;
      }
    } catch (error) {
      if (newKey) await deleteObjectR2(newKey);
      return { ok: false, error: error instanceof Error ? error.message : "No se pudo subir la imagen." };
    }
  }

  if ((removeCover || file) && existing?.area.coverKey && existing.area.coverKey !== newKey) {
    await deleteObjectR2(existing.area.coverKey);
  }

  refreshCatalog(saved.slug);
  return saved;
}

export async function deleteAreaCatalogAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Iniciá sesión para continuar." };
  const store = createAreaStore(getDb());
  const result = await deleteAreaCatalog(session, id, { store });
  if (!result.ok) return result;
  refreshCatalog();
  // Ya eliminada: se borra su portada (sin frenar si el almacenamiento falla).
  await removeStoredFiles([result.coverKey], "Área eliminada");
  return { ok: true };
}
