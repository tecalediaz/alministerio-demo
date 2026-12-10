import { deleteObjectR2 } from "@/lib/r2";
import { siteTramiteR2Key } from "@/lib/site-tramites";
import { documentKey } from "@/lib/tramite-documents";
import type { TramiteConfig } from "@/lib/tramite-types";

const IMAGE_VERSION = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Clave en R2 de la foto de un trámite, a partir de la URL guardada (`?v=<versión>`). */
export function tramiteImageKey(id: string, imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  let version: string | null;
  try {
    version = new URL(imageUrl, "https://alministerio.local").searchParams.get("v");
  } catch {
    return null;
  }
  return version && IMAGE_VERSION.test(version) ? siteTramiteR2Key(id, version) : siteTramiteR2Key(id);
}

/** Documentos subidos al almacenamiento (los enlaces externos no tienen archivo propio). */
export function tramiteDocumentKeys(id: string, config: Pick<TramiteConfig, "documents"> | null | undefined): string[] {
  return (config?.documents ?? []).flatMap((document) =>
    document.id && document.mimeType && ASSET_ID.test(document.id) ? [documentKey(id, document.id)] : [],
  );
}

/** Archivos que estaban antes y ya no están: los reemplazados o quitados al guardar. */
export function replacedDocumentKeys(
  id: string,
  before: Pick<TramiteConfig, "documents"> | null | undefined,
  after: Pick<TramiteConfig, "documents"> | null | undefined,
): string[] {
  const kept = new Set(tramiteDocumentKeys(id, after));
  return tramiteDocumentKeys(id, before).filter((key) => !kept.has(key));
}

/**
 * Borrado tolerante a fallas: se llama después de confirmar el cambio en la base y nunca
 * la frena. Si R2 falla, deja constancia sin claves ni datos de la persona.
 */
export async function removeStoredFiles(keys: (string | null | undefined)[], context: string): Promise<void> {
  const unique = [...new Set(keys.filter((key): key is string => Boolean(key)))];
  const results = await Promise.allSettled(unique.map((key) => deleteObjectR2(key)));
  const failed = results.filter((result) => result.status === "rejected").length;
  if (failed) console.error(`${context}: no se pudieron borrar ${failed} de ${unique.length} archivos en R2.`);
}
