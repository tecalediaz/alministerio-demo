import type { CalendarAiDraft } from "@/lib/al-calendario/calendar-kinds";

function foldText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokens(value: string): Set<string> {
  return new Set(foldText(value).split(" ").filter((t) => t.length >= 3));
}

function words(value: string): Set<string> {
  return new Set(foldText(value).split(" ").filter(Boolean));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) {
    if (b.has(t)) inter += 1;
  }
  return inter / (a.size + b.size - inter);
}

/** Agrupa títulos emparentados (memoria de IA). No usar para bloquear altas. */
export function titlesSimilar(a: string, b: string): boolean {
  const fa = foldText(a);
  const fb = foldText(b);
  if (!fa || !fb) return false;
  if (fa === fb) return true;
  if (fa.length >= 6 && fb.length >= 6 && (fa.includes(fb) || fb.includes(fa))) {
    return true;
  }
  return jaccard(tokens(a), tokens(b)) >= 0.55;
}

/** Misma actividad, no una variante del mismo día. */
export function titlesAreDuplicates(a: string, b: string): boolean {
  const fa = foldText(a);
  const fb = foldText(b);
  if (!fa || !fb) return false;
  if (fa === fb) return true;
  const wa = words(a);
  const wb = words(b);
  if (wa.size === 0 || wb.size === 0) return false;
  const shorter = Math.min(wa.size, wb.size);
  const longer = Math.max(wa.size, wb.size);
  if (shorter / longer < 0.85) return false;
  return jaccard(wa, wb) >= 0.9;
}

export function filterNewAiDrafts(
  drafts: CalendarAiDraft[],
  existing: { title: string; date: string }[],
): CalendarAiDraft[] {
  const byDate = new Map<string, string[]>();
  for (const row of existing) {
    const list = byDate.get(row.date);
    if (list) list.push(row.title);
    else byDate.set(row.date, [row.title]);
  }

  const kept: CalendarAiDraft[] = [];
  for (const draft of drafts) {
    const titles = byDate.get(draft.date) ?? [];
    const already = titles.some((title) =>
      titlesAreDuplicates(draft.title, title),
    );
    if (already) continue;
    kept.push(draft);
    byDate.set(draft.date, [...titles, draft.title]);
  }
  return kept;
}
