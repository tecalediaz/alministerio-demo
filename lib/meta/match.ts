export type AccountForMatch = {
  id: string;
  name: string;
  networks: { platform: string; username?: string; profileUrl?: string }[];
};

function normalizeName(value: string | undefined): string {
  return (value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function normalizeUser(value: string | undefined): string {
  return (value ?? "").trim().replace(/^@+/, "").toLowerCase();
}

const RESERVED_SEGMENTS = new Set(["p", "reel", "reels", "stories", "explore"]);

function instagramHandle(profileUrl: string | undefined): string {
  const raw = (profileUrl ?? "").trim();
  if (!raw) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase();
    if (host !== "instagram.com" && host !== "www.instagram.com") return "";
    const first = normalizeUser(url.pathname.split("/").filter(Boolean)[0]);
    return RESERVED_SEGMENTS.has(first) ? "" : first;
  } catch {
    return "";
  }
}

export function matchPageToAccount(page: { name: string; igUsername: string | null }, accounts: AccountForMatch[]): string | null {
  const ig = normalizeUser(page.igUsername ?? undefined);
  if (ig) {
    const byInstagram = accounts.filter((account) =>
      account.networks.some((n) => n.platform === "INSTAGRAM" && (normalizeUser(n.username) === ig || instagramHandle(n.profileUrl) === ig)),
    );
    if (byInstagram.length === 1) return byInstagram[0].id;
    if (byInstagram.length > 1) return null;
  }
  const name = normalizeName(page.name);
  if (!name) return null;
  const byName = accounts.filter(
    (account) =>
      normalizeName(account.name) === name ||
      account.networks.some((n) => n.platform === "FACEBOOK" && normalizeName(n.username) === name),
  );
  return byName.length === 1 ? byName[0].id : null;
}
