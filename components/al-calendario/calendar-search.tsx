"use client";

import { useEffect, useId, useRef, useState } from "react";
import { searchAlCalendarEventsAction } from "@/app/actions/al-calendar-events";
import { SearchInput } from "@/components/ui/search-input";
import type { CalendarSelection } from "@/lib/al-calendario/calendar-access";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import { calendarFailureEffect } from "@/lib/al-calendario/calendar-failure";
import { KIND_LABEL, KIND_TAG_CLASS } from "@/lib/al-calendario/calendar-kinds";
import { CalendarRequestGate } from "@/lib/al-calendario/calendar-request-state";
import { CALENDAR_TZ } from "@/lib/al-calendario/dates";

function formatHitDate(iso: string): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: CALENDAR_TZ,
  }).format(new Date(iso));
}

export function CalendarSearch({
  onPick,
  selection,
  blocked,
  onDenied,
  className = "",
}: {
  selection: CalendarSelection;
  blocked: boolean;
  onDenied: (message: string) => void;
  onPick: (event: AlCalendarEventDTO) => void;
  className?: string;
}) {
  const gate = useRef(new CalendarRequestGate());
  const onDeniedRef = useRef(onDenied);
  onDeniedRef.current = onDenied;
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [hits, setHits] = useState<AlCalendarEventDTO[]>([]);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const q = query.trim();
    setHits([]);
    setError(null);
    if (blocked || q.length < 2) {
      setPending(false);
      return;
    }
    const currentGate = gate.current;
    const key = JSON.stringify(selection) + q;
    const token = currentGate.begin(key);
    let cancel = false;
    setPending(true);
    const t = window.setTimeout(() => {
      void searchAlCalendarEventsAction(q, selection)
        .then((r) => {
          if (cancel || !gate.current.accept(token, key)) return;
          setPending(false);
          if (r && "ok" in r && r.ok) {
            setHits(r.events);
            setActive(0);
            setOpen(true);
          } else if ("error" in r) {
            gate.current.invalidate();
            setHits([]);
            setError(r.error);
            if (calendarFailureEffect(r).blockMutations) onDeniedRef.current(r.error);
          }
        })
        .catch(() => {
          if (!cancel && currentGate.accept(token, key)) {
            setPending(false);
            setHits([]);
            setError("No se pudo buscar. Probá de nuevo.");
          }
        });
    }, 220);
    return () => {
      cancel = true;
      currentGate.invalidate();
      window.clearTimeout(t);
    };
  }, [query, selection, blocked]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (boxRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function pick(event: AlCalendarEventDTO) {
    setOpen(false);
    setQuery("");
    setHits([]);
    onPick(event);
  }

  const showList = open && query.trim().length >= 2;

  return (
    <div ref={boxRef} className={`relative min-w-0 ${className}`.trim()}>
      <SearchInput
        value={query}
        onValueChange={(next) => {
          setQuery(next);
          setOpen(true);
        }}
        placeholder="Buscar evento"
        aria-label="Buscar en el calendario"
        role="combobox"
        disabled={blocked}
        autoComplete="off"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={showList}
        aria-activedescendant={
          showList && hits[active] ? `${listId}-${hits[active].id}` : undefined
        }
        onFocus={() => {
          if (query.trim().length >= 2) setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            if (!showList) return;
            e.preventDefault();
            setOpen(false);
            return;
          }
          if (!showList || hits.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(hits.length - 1, i + 1));
            return;
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            const hit = hits[active];
            if (hit) pick(hit);
          }
        }}
      />
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Resultados"
          className="menu absolute left-0 top-full z-30 mt-1 max-h-72 w-[min(22rem,calc(100vw-1.5rem))] min-w-full overflow-y-auto"
        >
          {error ? (
            <li role="alert" className="px-2.5 py-2 text-[13px] text-[var(--destructive)]">
              {error}
            </li>
          ) : pending && hits.length === 0 ? (
            <li className="px-2.5 py-2 text-[13px] text-[var(--muted)]">Buscando…</li>
          ) : hits.length === 0 ? (
            <li className="px-2.5 py-2 text-[13px] text-[var(--muted)]">
              No hay eventos con ese texto.
            </li>
          ) : (
            hits.map((hit, i) => (
              <li key={hit.id} role="none">
                <button
                  type="button"
                  role="option"
                  id={`${listId}-${hit.id}`}
                  aria-selected={i === active}
                  tabIndex={-1}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(hit)}
                  className={`flex w-full min-w-0 flex-col items-start gap-0.5 rounded-md px-2.5 py-1.5 text-left ${
                    i === active ? "bg-[var(--muted-bg)]" : ""
                  }`}
                >
                  <span className="w-full truncate text-sm font-medium text-[var(--foreground)]">
                    {hit.title}
                  </span>
                  <span className="flex w-full min-w-0 items-center gap-1.5 text-xs text-[var(--muted)]">
                    <span className="shrink-0">{formatHitDate(hit.startsAt)}</span>
                    <span className="min-w-0 truncate">· {hit.areaName}</span>
                    {hit.kind !== "ACTIVIDAD" ? (
                      <span className={`badge ml-auto shrink-0 ${KIND_TAG_CLASS[hit.kind].selected}`}>
                        {KIND_LABEL[hit.kind]}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
