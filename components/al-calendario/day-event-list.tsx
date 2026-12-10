"use client";

import { formatEventSchedule } from "@/components/al-calendario/calendar-month-utils";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import {
  KIND_LABEL,
  KIND_TAG_CLASS,
  type CalendarEventKind,
} from "@/lib/al-calendario/calendar-kinds";

const KIND_BAR_CLASS: Record<CalendarEventKind, string> = {
  EFEMERIDE: "bg-[var(--success)]",
  ACTIVIDAD: "bg-[var(--accent)]",
  CUMPLEANOS: "bg-[var(--warning)]",
  GENERAL: "bg-[var(--muted)]",
};

/** Lista de eventos de un día: horario, título y área. Tocar una fila abre el detalle. */
export function DayEventList({
  events,
  loading = false,
  emptyHint,
  onOpenEvent,
}: {
  events: AlCalendarEventDTO[];
  loading?: boolean;
  /** Texto de ayuda bajo "No hay eventos este día". */
  emptyHint?: string;
  onOpenEvent: (event: AlCalendarEventDTO) => void;
}) {
  if (events.length === 0) {
    return (
      <div className="px-3 py-5 text-center">
        <p className="text-sm font-medium text-[var(--foreground)]">
          {loading ? "Cargando eventos…" : "No hay eventos este día"}
        </p>
        {!loading && emptyHint ? (
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">{emptyHint}</p>
        ) : null}
      </div>
    );
  }
  return (
    <ul className="row-list">
      {events.map((event) => {
        const kind = event.kind ?? "ACTIVIDAD";
        return (
          <li key={event.id}>
            <button
              type="button"
              onClick={() => onOpenEvent(event)}
              className="row w-full items-stretch gap-2.5 text-left"
            >
              <span className={`w-1 shrink-0 rounded-sm ${KIND_BAR_CLASS[kind]}`} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium break-words text-[var(--foreground)]">
                  {event.title}
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-[var(--muted)]">
                  <span className="tabular-nums">{formatEventSchedule(event)}</span>
                  <span className="min-w-0 break-words">· {event.areaName}</span>
                  {kind !== "ACTIVIDAD" ? (
                    <span className={`badge ${KIND_TAG_CLASS[kind].selected}`}>{KIND_LABEL[kind]}</span>
                  ) : null}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
