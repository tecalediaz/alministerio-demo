import { CARD_IMAGE_MAX_BYTES } from "./card-image";

export const GESTION_TITLE_MAX = 160;
/** El sitio muestra la descripción completa junto a la imagen del carrusel: tiene que ser breve. */
export const GESTION_SUMMARY_MAX = 600;
export const GESTION_IMAGE_MAX_BYTES = CARD_IMAGE_MAX_BYTES;
export const GESTION_IMAGE_MAX_EDGE = 2400;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function siteGestionR2Key(id: string, version?: string): string {
  return `site-gestiones/${id}${version ? `/${version}` : ""}`;
}

export function resolveGestionImageKey(id:string,key:string|null):string|null {
  const legacy=siteGestionR2Key(id);
  if(key===null||key===legacy)return legacy;
  const prefix=`${legacy}/`;
  return key.startsWith(prefix)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key.slice(prefix.length))?key:null;
}

export function appPublicOrigin(): string {
  const fromEnv = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_PUBLIC_URL ||
    ""
  )
    .trim()
    .replace(/\/$/, "");
  if (fromEnv) return fromEnv.startsWith("http") ? fromEnv : `https://${fromEnv}`;

  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) {
    return production.startsWith("http") ? production : `https://${production}`;
  }

  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) {
    return vercel.startsWith("http") ? vercel : `https://${vercel}`;
  }

  return "http://localhost:3000";
}

export function siteGestionImagePublicUrl(
  id: string,
  versionMs: number,
  originOverride?: string,
  imageKey?: string,
): string {
  const r2 = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "");
  if (r2) return `${r2}/${imageKey ?? siteGestionR2Key(id)}?v=${versionMs}`;
  const origin = (originOverride || appPublicOrigin()).replace(/\/$/, "");
  return `${origin}/api/public/gestiones/${id}/image?v=${versionMs}`;
}

export function isAllowedGestionImageType(mimeType: string): boolean {
  return ALLOWED_IMAGE_TYPES.has(mimeType);
}
