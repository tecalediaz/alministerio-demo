import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";

import { getSignedGetUrl } from "@/lib/r2";

function extForMime(mimeType: string, originalName: string | null): string {
  if (originalName?.includes(".")) {
    const e = path.extname(originalName).slice(0, 8);
    if (e) return e;
  }
  if (mimeType.includes("jpeg") || mimeType.includes("jpg")) return ".jpg";
  if (mimeType.includes("png")) return ".png";
  if (mimeType.includes("webp")) return ".webp";
  if (mimeType.includes("gif")) return ".gif";
  return ".bin";
}

/** Descarga un objeto de R2 a un archivo temporal (p. ej. subida a Instagram). */
export async function downloadR2AssetToTempFile(opts: {
  r2Key: string;
  mimeType: string;
  originalName: string | null;
}): Promise<{ filePath: string; cleanup: () => void }> {
  const url = await getSignedGetUrl(opts.r2Key, 3600);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`No se pudo descargar el medio (${res.status})`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const dir = mkdtempSync(path.join(tmpdir(), "social-hub-media-"));
  const ext = extForMime(opts.mimeType, opts.originalName);
  const filePath = path.join(dir, `asset${ext}`);
  writeFileSync(filePath, buf);
  const cleanup = () => {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  };
  return { filePath, cleanup };
}
