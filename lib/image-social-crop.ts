import sharp from "sharp";

/**
 * Proporciones admitidas en Instagram (y regla general para el hub).
 * Se elige la más cercana al aspecto original para minimizar recorte.
 */
const SOCIAL_RATIOS: { w: number; h: number }[] = [
  { w: 4, h: 5 },
  { w: 1, h: 1 },
  { w: 3, h: 4 },
  { w: 191, h: 100 },
];

function ratioWH(r: { w: number; h: number }): number {
  return r.w / r.h;
}

export function pickClosestSocialAspectRatio(
  srcWidth: number,
  srcHeight: number,
): { w: number; h: number } {
  const srcR = srcWidth / srcHeight;
  let best = SOCIAL_RATIOS[0]!;
  let bestDiff = Infinity;
  for (const r of SOCIAL_RATIOS) {
    const t = ratioWH(r);
    const diff = Math.abs(Math.log(srcR) - Math.log(t));
    if (diff < bestDiff) {
      bestDiff = diff;
      best = r;
    }
  }
  return best;
}

const SKIP_CROP_MIME = new Set([
  "image/gif",
  "image/svg+xml",
  "image/x-icon",
  "image/vnd.microsoft.icon",
]);

/**
 * Recorte centrado al aspecto social más cercano; salida JPEG.
 * Si no aplica (no imagen raster, sin sharp, etc.) devuelve el buffer original.
 */
export async function cropImageBufferSocialCenter(
  input: Buffer,
  mimeType: string,
): Promise<{ buffer: Buffer; mimeType: string; cropped: boolean }> {
  if (!mimeType.startsWith("image/") || SKIP_CROP_MIME.has(mimeType)) {
    return { buffer: input, mimeType, cropped: false };
  }

  let meta: sharp.Metadata;
  try {
    meta = await sharp(input).metadata();
  } catch {
    return { buffer: input, mimeType, cropped: false };
  }

  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (w < 2 || h < 2) {
    return { buffer: input, mimeType, cropped: false };
  }

  const pick = pickClosestSocialAspectRatio(w, h);
  const targetR = ratioWH(pick);
  const srcR = w / h;

  let left = 0;
  let top = 0;
  let ew = w;
  let eh = h;

  if (srcR > targetR) {
    ew = Math.max(1, Math.round(h * targetR));
    left = Math.floor((w - ew) / 2);
  } else if (srcR < targetR) {
    eh = Math.max(1, Math.round(w / targetR));
    top = Math.floor((h - eh) / 2);
  }

  try {
    const pipeline = sharp(input)
      .extract({ left, top, width: ew, height: eh })
      .jpeg({ quality: 92, mozjpeg: true });

    const out = await pipeline.toBuffer();
    return { buffer: out, mimeType: "image/jpeg", cropped: true };
  } catch {
    return { buffer: input, mimeType, cropped: false };
  }
}
