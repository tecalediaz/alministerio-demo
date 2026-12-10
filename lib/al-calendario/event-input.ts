import type { CalendarEventField } from "./calendar-failure";
import { isAllDayKind, type CalendarEventKind } from "./calendar-kinds";
import { allDayEndInstant, allDayStartInstant, zonedDateTimeToInstant } from "./dates";

/** Tipo con el que se crea un evento cargado a mano. */
export const MANUAL_EVENT_KIND: CalendarEventKind = "ACTIVIDAD";

/** `YYYY-MM-DD` que existe en el calendario (rechaza `2026-02-31`). */
export function isRealYmd(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1000 || mo < 1 || mo > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

/** `HH:MM` de 00:00 a 23:59 (rechaza `25:99`). */
export function isRealHm(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * Tipo y "todo el día" que manda el formulario.
 * Al editar o duplicar se conservan los del evento original; al crear, actividad con horario
 * salvo que se marque "Todo el día".
 */
export function eventFormMeta(
  source: { kind: CalendarEventKind; allDay: boolean } | null,
): { kind: CalendarEventKind; allDay: boolean } {
  return source
    ? { kind: source.kind, allDay: source.allDay }
    : { kind: MANUAL_EVENT_KIND, allDay: false };
}

/** "Todo el día" explícito si llega; si no (lotes de IA), se deduce del tipo. */
export function resolveEventAllDay(kind: CalendarEventKind, allDay?: boolean | null): boolean {
  return typeof allDay === "boolean" ? allDay : isAllDayKind(kind);
}

export type CalendarEventTimesInput = {
  startDate: string;
  startTime?: string | null;
  endTime?: string | null;
  allDay: boolean;
};

export type CalendarEventTimesResult =
  | { ok: true; startsAt: Date; endsAt: Date | null }
  | { ok: false; field: CalendarEventField; error: string };

/** Valida fecha y horas reales (zona del calendario) y devuelve los instantes a guardar. */
export function resolveCalendarEventTimes(input: CalendarEventTimesInput): CalendarEventTimesResult {
  const date = (input.startDate ?? "").trim();
  if (!date) return { ok: false, field: "startDate", error: "Elegí una fecha." };
  if (!isRealYmd(date)) {
    return { ok: false, field: "startDate", error: "Esa fecha no existe. Revisá el día y el mes." };
  }
  if (input.allDay) {
    return { ok: true, startsAt: allDayStartInstant(date), endsAt: allDayEndInstant(date) };
  }

  const start = (input.startTime ?? "").trim();
  if (!start) return { ok: false, field: "startTime", error: "La hora de inicio es obligatoria." };
  if (!isRealHm(start)) {
    return { ok: false, field: "startTime", error: "Hora inválida. Usá HH:MM, de 00:00 a 23:59." };
  }
  const end = (input.endTime ?? "").trim();
  if (end && !isRealHm(end)) {
    return { ok: false, field: "endTime", error: "Hora inválida. Usá HH:MM, de 00:00 a 23:59." };
  }

  const startsAt = zonedDateTimeToInstant(`${date}T${start}`);
  const endsAt = end ? zonedDateTimeToInstant(`${date}T${end}`) : null;
  if (endsAt && endsAt.getTime() < startsAt.getTime()) {
    return {
      ok: false,
      field: "endTime",
      error: "La hora de fin no puede ser anterior a la de inicio.",
    };
  }
  return { ok: true, startsAt, endsAt };
}
