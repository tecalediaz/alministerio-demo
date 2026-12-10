import { titlesSimilar } from "@/lib/al-calendario/event-similarity";
import type { CalendarEventKind } from "@/lib/al-calendario/calendar-kinds";
import { CALENDAR_TZ } from "@/lib/al-calendario/dates";

export type CalendarAiMemoryEvent = {
  title: string;
  description: string | null;
  link: string | null;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  kind: CalendarEventKind;
};

const MAX_CLUSTERS = 24;
const MAX_CHARS = 3200;
const MAX_NOTES = 80;

function timeArt(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CALENDAR_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

function mostCommon<T>(items: T[]): T | null {
  if (items.length === 0) return null;
  const counts = new Map<T, number>();
  for (const item of items) {
    counts.set(item, (counts.get(item) ?? 0) + 1);
  }
  let best: T = items[0];
  let bestCount = 0;
  for (const [item, count] of counts) {
    if (count > bestCount) {
      best = item;
      bestCount = count;
    }
  }
  return best;
}

type Cluster = {
  title: string;
  events: CalendarAiMemoryEvent[];
};

function clusterLine(cluster: Cluster): string {
  const kind = mostCommon(cluster.events.map((e) => e.kind)) ?? "ACTIVIDAD";
  const timed = cluster.events.filter((e) => !e.allDay);
  const allDay = timed.length * 2 < cluster.events.length;
  let schedule = "todo el día";
  if (!allDay) {
    const start = mostCommon(timed.map((e) => timeArt(e.startsAt)));
    const ends = timed.flatMap((e) => (e.endsAt ? [timeArt(e.endsAt)] : []));
    const end = mostCommon(ends);
    schedule = start ? (end ? `${start}–${end}` : start) : "sin horario fijo";
  }
  const notes = cluster.events
    .map((e) => e.description?.trim() ?? "")
    .find((n) => n.length > 0);
  const notesBit = notes ? ` · notas: ${notes.slice(0, MAX_NOTES)}` : "";
  const link = mostCommon(
    cluster.events.flatMap((e) => (e.link?.trim() ? [e.link.trim()] : [])),
  );
  const linkBit = link ? ` · link: ${link}` : "";
  return `- "${cluster.title}" ×${cluster.events.length} · ${kind} · ${schedule}${notesBit}${linkBit}`;
}

/** Compacta eventos guardados en patrones para el prompt de la IA. */
export function buildCalendarAiMemory(events: CalendarAiMemoryEvent[]): string {
  if (events.length === 0) return "";

  const clusters: Cluster[] = [];
  for (const event of events) {
    const cluster = clusters.find((c) => titlesSimilar(c.title, event.title));
    if (cluster) {
      cluster.events.push(event);
      continue;
    }
    clusters.push({ title: event.title, events: [event] });
  }

  const ranked = clusters.toSorted(
    (a, b) => b.events.length - a.events.length,
  );
  const lines = ranked.slice(0, MAX_CLUSTERS).map(clusterLine);
  while (lines.length > 4) {
    const body = lines.join("\n");
    if (body.length <= MAX_CHARS) break;
    lines.pop();
  }

  return `Memoria de actividades ya cargadas (patrones habituales; no los copies como eventos nuevos):\n${lines.join("\n")}`;
}
