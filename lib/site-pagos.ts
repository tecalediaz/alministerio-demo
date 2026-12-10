import {
  CALENDAR_TZ,
  zonedDateTimeToInstant,
} from "@/lib/al-calendario/dates";

export const ACREDITACION_SLUG = "acreditacion";
export const ACREDITACION_TITLE = "Acreditación";
/** Valor técnico: `site_tramites.area_slug` es NOT NULL. La ficha es ministerial, no se elige área. */
export const ACREDITACION_AREA_SLUG = "atencion-sede";

export const PAGO_PROGRAMA_MAX = 160;
export const PAGO_PERIODO_MAX = 80;
export const PAGO_NOTE_MAX = 500;

export const ART_TZ = CALENDAR_TZ;

export type PagoStatus = "scheduled" | "paid";

export function derivePagoStatus(
  scheduledAt: Date,
  paidAt: Date | null,
  now = new Date(),
): PagoStatus {
  if (paidAt) return "paid";
  if (scheduledAt.getTime() <= now.getTime()) return "paid";
  return "scheduled";
}

function dateParts(value: Date) {
  const parts = new Intl.DateTimeFormat("es-AR", {
    timeZone: ART_TZ,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    day: get("day"),
    month: get("month"),
    year: get("year"),
    hour: get("hour"),
    minute: get("minute"),
  };
}

function formatDiaMes(value: Date, includeYear: boolean) {
  const { day, month, year } = dateParts(value);
  if (includeYear) return `${day} de ${month} de ${year}`;
  return `${day} de ${month}`;
}

function formatHora(value: Date) {
  const { hour, minute } = dateParts(value);
  if (hour === "00" && minute === "00") return null;
  return `${hour}:${minute}`;
}

export function formatPagoEstado(
  scheduledAt: Date,
  paidAt: Date | null,
  now = new Date(),
): { status: PagoStatus; label: string } {
  const status = derivePagoStatus(scheduledAt, paidAt, now);
  const includeYear = dateParts(scheduledAt).year !== dateParts(now).year;
  const dia = formatDiaMes(scheduledAt, includeYear);
  const hora = formatHora(scheduledAt);
  if (status === "scheduled") {
    return {
      status,
      label: hora ? `Se pagará el ${dia} a las ${hora}` : `Se pagará el ${dia}`,
    };
  }
  return {
    status,
    label: hora ? `Acreditado el ${dia} a las ${hora}` : `Acreditado el ${dia}`,
  };
}

export function parseScheduledAtLocal(value: string): Date | null {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return null;
  try {
    return zonedDateTimeToInstant(trimmed);
  } catch {
    return null;
  }
}

export function instantToDatetimeLocal(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ART_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function nowDatetimeLocal(): string {
  return instantToDatetimeLocal(new Date());
}
