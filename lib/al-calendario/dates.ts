/** Zona usada para interpretar fechas “locales” del calendario (sin DST). */
export const CALENDAR_TZ = "America/Argentina/Buenos_Aires";
export const CALENDAR_TZ_OFFSET = "-03:00";

/** Día calendario en ART (no depende del TZ del servidor). */
export function todayYmdInCalendarTz(now = new Date()): {
  y: number;
  m: number;
  d: number;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CALENDAR_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const d = Number(parts.find((p) => p.type === "day")?.value);
  return { y, m, d };
}

/** Día calendario en ART a partir de un instante ISO/Date. */
export function instantToYmd(value: string | Date): {
  y: number;
  m: number;
  d: number;
} {
  const date = typeof value === "string" ? new Date(value) : value;
  return todayYmdInCalendarTz(date);
}

/** Inicio del día (ART) como instante UTC; mediodía evita bordes raros en all-day. */
export function allDayStartInstant(isoDate: string): Date {
  const d = isoDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    throw new Error("Fecha inválida");
  }
  return new Date(`${d}T12:00:00.000${CALENDAR_TZ_OFFSET}`);
}

/** Fin del mismo día (ART), inclusive. */
export function allDayEndInstant(isoDate: string): Date {
  const d = isoDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    throw new Error("Fecha inválida");
  }
  return new Date(`${d}T23:59:59.999${CALENDAR_TZ_OFFSET}`);
}

/** `YYYY-MM-DDTHH:mm` interpretado en ART → Date UTC. */
export function zonedDateTimeToInstant(isoLocal: string): Date {
  const s = isoLocal.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) {
    throw new Error("Fecha y hora inválidas");
  }
  return new Date(`${s}:00.000${CALENDAR_TZ_OFFSET}`);
}

/** Primer instante del mes (year, month 1-12) en ART. */
export function monthRangeUtc(year: number, month: number): {
  rangeStart: Date;
  rangeEnd: Date;
} {
  const pad = (n: number) => String(n).padStart(2, "0");
  const startStr = `${year}-${pad(month)}-01`;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const endStr = `${nextYear}-${pad(nextMonth)}-01`;
  return {
    rangeStart: new Date(`${startStr}T00:00:00.000${CALENDAR_TZ_OFFSET}`),
    rangeEnd: new Date(`${endStr}T00:00:00.000${CALENDAR_TZ_OFFSET}`),
  };
}
