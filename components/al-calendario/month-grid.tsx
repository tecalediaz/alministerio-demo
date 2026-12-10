"use client";

import {
  WEEKDAYS,
  WEEKDAYS_COMPACT,
  eventChipLabel,
  formatTimeArt,
  isSameCalendarDay,
  monthLabel,
} from "@/components/al-calendario/calendar-month-utils";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import {
  KIND_CHIP_CLASS,
  type CalendarEventKind,
} from "@/lib/al-calendario/calendar-kinds";

const VISIBLE_EVENTS = 3;

/** Punto de color por tipo para la grilla compacta del celular. */
const KIND_DOT_CLASS: Record<CalendarEventKind, string> = {
  EFEMERIDE: "bg-[var(--success)]",
  ACTIVIDAD: "bg-[var(--accent)]",
  CUMPLEANOS: "bg-[var(--warning)]",
  GENERAL: "bg-[var(--muted)]",
};

function EventRow({
  event,
  tabIndex,
  onOpen,
}: {
  event: AlCalendarEventDTO;
  tabIndex: number;
  onOpen: (e: AlCalendarEventDTO) => void;
}) {
  const time = event.allDay ? null : formatTimeArt(event.startsAt);
  return (
    <button
      type="button"
      title={`${eventChipLabel(event)} · ${event.areaName}`}
      tabIndex={tabIndex}
      onClick={() => onOpen(event)}
      className={`pointer-events-auto flex w-full min-w-0 shrink-0 items-baseline gap-1 rounded-sm border-l-2 px-1 py-0.5 text-left text-xs leading-4 text-[var(--foreground)] hover:opacity-75 ${
        KIND_CHIP_CLASS[event.kind ?? "ACTIVIDAD"]
      }`}
    >
      {time ? <span className="shrink-0 tabular-nums text-[var(--muted)]">{time}</span> : null}
      <span className="min-w-0 flex-1 truncate font-medium">{event.title}</span>
    </button>
  );
}

/**
 * Grilla mensual. Desde 768 px cada celda muestra hasta 3 eventos con texto;
 * en celular las celdas son compactas y solo llevan puntos de color.
 */
export function MonthGrid({
  year,
  month,
  cells,
  eventsByDay,
  selectedDay,
  today,
  onSelectDay,
  onOpenEvent,
}: {
  year: number;
  month: number;
  cells: (number | null)[];
  eventsByDay: Map<number, AlCalendarEventDTO[]>;
  selectedDay: number;
  today: { y: number; m: number; d: number };
  onSelectDay: (day: number) => void;
  onOpenEvent: (e: AlCalendarEventDTO, day: number) => void;
}) {
  const label = monthLabel(year, month);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <div
      role="grid"
      aria-label={label}
      className="card flex min-h-0 flex-col overflow-hidden max-md:shrink-0 md:flex-1"
    >
      <div
        role="row"
        className="grid shrink-0 grid-cols-7 border-b border-[var(--border)] bg-[var(--muted-bg)]"
      >
        {WEEKDAYS.map((w, i) => (
          <div
            key={w}
            role="columnheader"
            aria-label={w}
            className="py-1.5 text-center text-xs font-medium text-[var(--muted)]"
          >
            <span className="md:hidden">{WEEKDAYS_COMPACT[i]}</span>
            <span className="max-md:hidden">{w}</span>
          </div>
        ))}
      </div>
      <div className="grid min-h-0 auto-rows-[2.75rem] grid-cols-7 md:flex-1 md:auto-rows-[minmax(7.5rem,1fr)] md:overflow-y-auto">
        {weeks.map((week, wi) => (
          <div key={wi} role="row" className="contents">
            {week.map((d, di) => {
              const lastRow = wi === weeks.length - 1;
              const border = `${di === 6 ? "" : "border-r"} ${lastRow ? "" : "border-b"} border-[var(--border-soft)]`;
              if (d == null) {
                return (
                  <div
                    key={di}
                    role="gridcell"
                    className={`min-w-0 bg-[color-mix(in_srgb,var(--muted-bg)_45%,transparent)] ${border}`}
                  />
                );
              }
              const selected = d === selectedDay;
              const isToday = isSameCalendarDay(year, month, d, today);
              const dayEvents = eventsByDay.get(d) ?? [];
              const extra = dayEvents.length - VISIBLE_EVENTS;
              return (
                <div
                  key={di}
                  role="gridcell"
                  aria-selected={selected}
                  className={`relative min-h-0 min-w-0 ${border} ${
                    selected ? "bg-[var(--accent-bg)]" : ""
                  }`}
                >
                  <button
                    type="button"
                    data-cal-day={d}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => onSelectDay(d)}
                    aria-current={isToday ? "date" : undefined}
                    aria-pressed={selected}
                    aria-label={`${d} de ${label}, ${
                      dayEvents.length === 0
                        ? "sin eventos"
                        : dayEvents.length === 1
                          ? "1 evento"
                          : `${dayEvents.length} eventos`
                    }`}
                    className={`absolute inset-0 focus-visible:-outline-offset-2 ${
                      selected
                        ? "shadow-[inset_0_0_0_1px_var(--accent)]"
                        : "hover:bg-[color-mix(in_srgb,var(--muted-bg)_60%,transparent)]"
                    }`}
                  />
                  <div className="pointer-events-none relative flex h-full min-h-0 flex-col items-center gap-0.5 p-1 md:items-stretch md:gap-1">
                    <span
                      className={`inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[13px] tabular-nums ${
                        isToday
                          ? "bg-[var(--accent)] font-semibold text-[var(--accent-fg)]"
                          : selected
                            ? "font-semibold text-[var(--accent-text)]"
                            : "text-[var(--foreground)]"
                      }`}
                    >
                      {d}
                    </span>

                    {/* Celular: puntos de color */}
                    {dayEvents.length > 0 ? (
                      <span className="flex h-1.5 items-center gap-0.5 md:hidden" aria-hidden>
                        {dayEvents.slice(0, VISIBLE_EVENTS).map((e) => (
                          <span
                            key={e.id}
                            className={`size-1.5 rounded-full ${KIND_DOT_CLASS[e.kind ?? "ACTIVIDAD"]}`}
                          />
                        ))}
                      </span>
                    ) : null}

                    {/* Tablet y escritorio: filas con hora y título */}
                    <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden max-md:hidden">
                      {dayEvents.slice(0, VISIBLE_EVENTS).map((e) => (
                        <EventRow
                          key={e.id}
                          event={e}
                          tabIndex={selected ? 0 : -1}
                          onOpen={(ev) => onOpenEvent(ev, d)}
                        />
                      ))}
                      {extra > 0 ? (
                        <span className="shrink-0 px-1 text-xs text-[var(--muted)]">
                          +{extra} más
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
