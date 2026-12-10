export type SocialPlatform = "instagram" | "facebook" | "x" | "tiktok";

export function detectSocialPlatform(raw: string): SocialPlatform | null {
  try {
    const value = raw.trim();
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    const matches = (domain: string) => host === domain || host.endsWith(`.${domain}`);
    if (matches("instagram.com")) return "instagram";
    if (matches("facebook.com") || matches("fb.com") || matches("fb.watch")) return "facebook";
    if (matches("tiktok.com")) return "tiktok";
    if (matches("x.com") || matches("twitter.com")) return "x";
    return null;
  } catch {
    return null;
  }
}

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram", facebook: "Facebook", x: "X", tiktok: "TikTok",
};
