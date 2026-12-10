import sharp from "sharp";
import { putObjectR2, deleteObjectR2, r2Configured } from "@/lib/r2";
import type { TramiteConfig } from "@/lib/tramite-types";

export const DOCUMENT_MAX_BYTES = 8 * 1024 * 1024;
export function documentKey(tramiteId: string, assetId: string) {
  return `site-tramite-documents/${tramiteId}/${assetId}`;
}
export async function prepareDocument(file: File): Promise<{ buffer: Buffer; mimeType: "application/pdf" | "image/jpeg" | "image/png"; extension: string }> {
  if (!file.size || file.size > DOCUMENT_MAX_BYTES) throw new Error("Cada archivo debe pesar hasta 8 MB.");
  const buffer = Buffer.from(await file.arrayBuffer());
  if (file.type === "application/pdf" && /\.pdf$/i.test(file.name) && buffer.subarray(0,5).toString() === "%PDF-") {
    return { buffer, mimeType: "application/pdf", extension: "pdf" };
  }
  if (!["image/jpeg", "image/png"].includes(file.type) || !/\.(jpe?g|png)$/i.test(file.name)) throw new Error("Solo se permiten PDF, JPG/JPEG y PNG.");
  const metadata = await sharp(buffer, { limitInputPixels: 40000000 }).metadata();
  if (metadata.format !== (file.type === "image/png" ? "png" : "jpeg")) throw new Error("El contenido del archivo no coincide con su formato.");
  return { buffer, mimeType: file.type as "image/jpeg" | "image/png", extension: file.type === "image/png" ? "png" : "jpg" };
}

/** Existing asset metadata comes exclusively from the stored record, never from browser-provided URLs. */
export async function saveDocuments(config: TramiteConfig, form: FormData, tramiteId: string, origin: string, existing?: TramiteConfig) {
  const keys: string[] = [];
  try {
    let total = 0;
    const documents: TramiteConfig["documents"] = [];
    for (const document of config.documents) {
      const file = document.id ? form.get(`document-${document.id}`) : null;
      if (file instanceof File && file.size) {
        total += file.size;
        if (total > 64 * 1024 * 1024) throw new Error("La carga completa no puede superar 64 MB.");
        if (!r2Configured()) throw new Error("Falta configurar el almacenamiento de archivos.");
        const prepared = await prepareDocument(file);
        const assetId = crypto.randomUUID();
        const key = documentKey(tramiteId, assetId);
        keys.push(key);
        await putObjectR2(key, prepared.buffer, prepared.mimeType);
        documents.push({ id: assetId, title: document.title, url: `${origin}/api/public/tramites/${tramiteId}/documents/${assetId}`, mimeType: prepared.mimeType, fileName: `${document.title.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0,120) || "documento"}.${prepared.extension}`, size: prepared.buffer.byteLength });
      } else {
        const saved = existing?.documents.find(d => document.id ? d.id === document.id : d.url === document.url);
        if (!saved) throw new Error("Cargá un archivo para cada documento.");
        const extension = saved.mimeType === "application/pdf" ? "pdf" : saved.mimeType === "image/png" ? "png" : "jpg";
        const fileName = saved.mimeType ? `${document.title.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0,120) || "documento"}.${extension}` : saved.fileName;
        documents.push({ ...saved, title: document.title, ...(fileName ? { fileName } : {}) });
      }
    }
    return { config: { ...config, documents }, keys };
  } catch (error) {
    await Promise.all(keys.map(deleteObjectR2));
    throw error;
  }
}
