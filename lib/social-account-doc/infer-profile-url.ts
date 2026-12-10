import type { SocialNetwork } from "./schema";

/** Quita @ inicial y espacios; el resultado sirve para armar URLs y guardar usuario. */
export function sanitizeSocialHandle(raw: string): string {
  return raw.trim().replace(/^@+/u, "").replace(/\s+/gu, "");
}

/**
 * URL pública típica del perfil según plataforma y nombre de usuario.
 * Si no hay handle válido, devuelve undefined.
 */
export function inferSocialProfileUrl(
  platform: SocialNetwork["platform"],
  rawUsername: string,
): string | undefined {
  const h = sanitizeSocialHandle(rawUsername);
  if (!h) return undefined;

  const seg = encodeURIComponent(h);

  switch (platform) {
    case "INSTAGRAM":
      return `https://www.instagram.com/${seg}/`;
    case "FACEBOOK":
      return `https://www.facebook.com/${seg}/`;
    case "X":
      return `https://x.com/${seg}`;
    case "TIKTOK":
      return `https://www.tiktok.com/@${seg}`;
    default:
      return undefined;
  }
}
