export type CalendarYmd = { year: number; month: number; day: number };

export function shiftYmd(
  year: number,
  month: number,
  day: number,
  deltaDays: number,
): CalendarYmd {
  const dt = new Date(year, month - 1, day + deltaDays);
  return { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate() };
}

export function weekEdgeYmd(
  year: number,
  month: number,
  day: number,
  edge: "start" | "end",
): CalendarYmd {
  const dt = new Date(year, month - 1, day);
  const mondayOffset = (dt.getDay() + 6) % 7;
  return shiftYmd(
    year,
    month,
    day,
    edge === "start" ? -mondayOffset : -mondayOffset + 6,
  );
}

export function clampDayInMonth(
  year: number,
  month: number,
  day: number,
): number {
  return Math.min(day, new Date(year, month, 0).getDate());
}
