import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import {
  CALENDAR_TZ,
  CALENDAR_TZ_OFFSET,
  todayYmdInCalendarTz,
} from "@/lib/al-calendario/dates";

export { todayYmdInCalendarTz };

export const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;
export const WEEKDAYS_COMPACT = ["L", "M", "X", "J", "V", "S", "D"] as const;

/** Primera columna = lunes (0 = lun, …, 6 = dom). */
export function mondayBasedWeekday(jsDay: number): number {
  return (jsDay + 6) % 7;
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function monthGridCells(year: number, month: number): (number | null)[] {
  const first = new Date(year, month - 1, 1);
  const pad = mondayBasedWeekday(first.getDay());
  const count = daysInMonth(year, month);
  const cells: (number | null)[] = [];
  for (let i = 0; i < pad; i++) cells.push(null);
  for (let d = 1; d <= count; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function dayRangeUtcArt(
  y: number,
  m: number,
  d: number,
): { start: Date; end: Date } {
  return {
    start: new Date(`${y}-${pad2(m)}-${pad2(d)}T00:00:00.000${CALENDAR_TZ_OFFSET}`),
    end: new Date(`${y}-${pad2(m)}-${pad2(d)}T23:59:59.999${CALENDAR_TZ_OFFSET}`),
  };
}

export function eventIntersectsDay(
  e: AlCalendarEventDTO,
  y: number,
  m: number,
  d: number,
): boolean {
  const { start: ds, end: de } = dayRangeUtcArt(y, m, d);
  const es = new Date(e.startsAt);
  const ee = e.endsAt ? new Date(e.endsAt) : es;
  return es.getTime() <= de.getTime() && ee.getTime() >= ds.getTime();
}

export function monthLabel(year: number, month: number): string {
  const d = new Date(year, month - 1, 1);
  return d.toLocaleDateString("es-AR", { month: "long", year: "numeric" });
}

export function monthName(year: number, month: number): string {
  const d = new Date(year, month - 1, 1);
  return d.toLocaleDateString("es-AR", { month: "long" });
}

export function dayHeading(year: number, month: number, day: number): string {
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function timeParts(iso: string): { hour: string; minute: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CALENDAR_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  return {
    hour: parts.find((p) => p.type === "hour")?.value ?? "00",
    minute: parts.find((p) => p.type === "minute")?.value ?? "00",
  };
}

export function formatTimeArt(iso: string): string {
  const { hour, minute } = timeParts(iso);
  return `${hour}:${minute}`;
}

export function formatEventSchedule(e: AlCalendarEventDTO): string {
  if (e.allDay) return "Todo el día";
  const start = formatTimeArt(e.startsAt);
  if (!e.endsAt) return start;
  return `${start} – ${formatTimeArt(e.endsAt)}`;
}

export function eventChipLabel(e: AlCalendarEventDTO): string {
  if (e.allDay) return e.title;
  return `${formatTimeArt(e.startsAt)} ${e.title}`;
}

export function sortDayEvents(list: AlCalendarEventDTO[]): AlCalendarEventDTO[] {
  return list.toSorted((a, b) => {
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
  });
}

export function eventsByDayMap(
  events: AlCalendarEventDTO[],
  year: number,
  month: number,
): Map<number, AlCalendarEventDTO[]> {
  const map = new Map<number, AlCalendarEventDTO[]>();
  const last = daysInMonth(year, month);
  for (const e of events) {
    for (let d = 1; d <= last; d++) {
      if (!eventIntersectsDay(e, year, month, d)) continue;
      const arr = map.get(d);
      if (arr) arr.push(e);
      else map.set(d, [e]);
    }
  }
  for (const [d, list] of map) {
    map.set(d, sortDayEvents(list));
  }
  return map;
}

export function ymd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function isSameCalendarDay(
  year: number,
  month: number,
  day: number,
  t: { y: number; m: number; d: number },
): boolean {
  return year === t.y && month === t.m && day === t.d;
}
