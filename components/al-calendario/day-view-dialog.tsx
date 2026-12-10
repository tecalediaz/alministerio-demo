"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  dayHeading,
  formatEventSchedule,
} from "@/components/al-calendario/calendar-month-utils";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import {
  KIND_LABEL,
  KIND_TAG_CLASS,
} from "@/lib/al-calendario/calendar-kinds";
import { handleFocusTrap } from "@/lib/focus-trap";
import { useCalDialogPresence } from "@/components/al-calendario/use-cal-dialog-presence";
import { calendarLinkLabel } from "@/lib/al-calendario/event-link";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/50";

function IconPlus({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function DayViewDialog({
  open,
  year,
  month,
  day,
  events,
  onClose,
  onOpenEvent,
  onCreate,canCreate,
  locked = false,
}: {
  open: boolean;
  year: number;
  month: number;
  day: number;
  events: AlCalendarEventDTO[];
  onClose: () => void;
  onOpenEvent: (event: AlCalendarEventDTO) => void;
  canCreate:boolean;
  onCreate: () => void;
  locked?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const heading = dayHeading(year, month, day);
  const { mounted, leaving } = useCalDialogPresence(open);
  const active = open && !leaving && !locked;

  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mounted]);

  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => {
      panelRef.current
        ?.querySelector<HTMLButtonElement>("[data-cal-day-close]")
        ?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [active, year, month, day]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      handleFocusTrap(e, panelRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 ${leaving ? "pointer-events-none" : ""}`}
      onClick={onClose}
    >
      <div
        className={`liquid-glass-overlay ${leaving ? "cal-dialog-overlay-out" : "cal-dialog-overlay"}`}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Actividades del ${heading}`}
        inert={locked || leaving || undefined}
        className={`liquid-glass relative z-[1] flex max-h-[min(88dvh,44rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl ${leaving ? "cal-dialog-panel-out" : "cal-dialog-panel"}`}
        onClick={(e) => e.stopPropagation()}
        style={{
          paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        <button
          type="button"
          data-cal-day-close
          onClick={onClose}
          aria-label="Cerrar"
          className={`absolute top-3 right-3 z-20 inline-flex size-8 items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)] ${FOCUS_RING}`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="size-5"
            aria-hidden
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>

        <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 sm:px-5">
          <div>
            <p className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
              Día
            </p>
            <h2 className="mt-1.5 pr-8 text-xl font-semibold capitalize leading-snug text-[var(--foreground)]">
              {heading}
            </h2>
          </div>

          <div>
            <p className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
              Actividades
            </p>
            {events.length === 0 ? (
              <p className="mt-2 text-base text-[var(--muted)]">
                No hay actividades este día.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {events.map((event) => (
                  <li key={event.id}>
                    <button
                      type="button"
                      onClick={() => onOpenEvent(event)}
                      className={`flex w-full flex-col items-start gap-1.5 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-left hover:bg-[var(--muted-bg)]/50 ${FOCUS_RING}`}
                    >
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs ${KIND_TAG_CLASS[event.kind].selected}`}
                      >
                        {KIND_LABEL[event.kind]}
                      </span>
                      <span className="max-w-full min-w-0 text-base font-semibold leading-snug break-words text-[var(--foreground)]">
                        {event.title} · {event.areaName}
                      </span>
                      <span className="text-sm text-[var(--muted)]">
                        {formatEventSchedule(event)}
                      </span>
                      {event.link ? (
                        <span className="max-w-full min-w-0 break-all text-sm text-[var(--accent)]">
                          {calendarLinkLabel(event.link)}
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end border-t border-[var(--border)]/80 px-4 pt-3 sm:px-5">
          {canCreate&&<button
            type="button"
            onClick={onCreate}
            aria-label={`Nuevo evento el ${heading}`}
            className={`inline-flex size-10 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-90 ${FOCUS_RING}`}
          >
            <span className="cal-plus-spin inline-flex">
              <IconPlus className="size-5" />
            </span>
          </button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
