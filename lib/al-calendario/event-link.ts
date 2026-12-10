const LINK_MAX = 2000;

export function parseCalendarLink(raw: unknown): string | null {
  if (raw == null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (trimmed.length > LINK_MAX) return null;
  const withProtocol = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function calendarLinkFromInput(raw: unknown): {
  error?: string;
  link: string | null;
} {
  if (raw == null || String(raw).trim() === "") return { link: null };
  const link = parseCalendarLink(raw);
  if (!link) return { error: "El link no es válido.", link: null };
  return { link };
}

export function calendarLinkLabel(href: string): string {
  try {
    const url = new URL(href);
    const host = url.hostname.replace(/^www\./, "");
    const path = url.pathname === "/" ? "" : url.pathname;
    const label = `${host}${path}`;
    return label.length > 48 ? `${label.slice(0, 45)}…` : label;
  } catch {
    return href.length > 48 ? `${href.slice(0, 45)}…` : href;
  }
}
