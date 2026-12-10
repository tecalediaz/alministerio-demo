"use client";
import {calendarFailureEffect} from "@/lib/al-calendario/calendar-failure";
import type {CalendarSelection} from '@/lib/al-calendario/calendar-access';
import {CalendarRequestGate} from '@/lib/al-calendario/calendar-request-state';

import { useEffect, useId, useRef, useState } from "react";
import { searchAlCalendarEventsAction } from "@/app/actions/al-calendar-events";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import { KIND_LABEL, KIND_TAG_CLASS } from "@/lib/al-calendario/calendar-kinds";
import { CALENDAR_TZ } from "@/lib/al-calendario/dates";
import { inputClass } from "@/lib/ui/styles";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/50";

function formatHitDate(iso: string): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: CALENDAR_TZ,
  }).format(new Date(iso));
}

export function CalendarSearch({
  onPick,selection,blocked,onDenied,
}: {
  selection:CalendarSelection;blocked:boolean;onDenied:(message:string)=>void;
  onPick: (event: AlCalendarEventDTO) => void;
}) {
  const gate=useRef(new CalendarRequestGate());
  const onDeniedRef=useRef(onDenied);onDeniedRef.current=onDenied;
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [hits, setHits] = useState<AlCalendarEventDTO[]>([]);
  const [active, setActive] = useState(0);
  const [error,setError]=useState<string|null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const q = query.trim();
    setHits([]);setError(null);
    if (blocked||q.length < 2) {
      setHits([]);
      setPending(false);
      return;
    }
    const currentGate=gate.current;
    const key=JSON.stringify(selection)+q,token=currentGate.begin(key);
    let cancel = false;
    setPending(true);
    const t = window.setTimeout(() => {
      void searchAlCalendarEventsAction(q,selection).then((r) => {
        if (cancel||!gate.current.accept(token,key)) return;
        setPending(false);
        if (r && "ok" in r && r.ok) {
          setHits(r.events);
          setActive(0);
          setOpen(true);
        }else if("error" in r){gate.current.invalidate();setHits([]);setError(r.error);if(calendarFailureEffect(r).blockMutations)onDeniedRef.current(r.error);}
      }).catch(()=>{if(!cancel&&currentGate.accept(token,key)){setPending(false);setHits([]);setError("No se pudo buscar. Reintentá.");}});
    }, 220);
    return () => {
      cancel = true;currentGate.invalidate();
      window.clearTimeout(t);
    };
  }, [query,selection,blocked]);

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
    <div ref={boxRef} className="relative min-w-0 max-w-sm flex-1">
      <label className="sr-only" htmlFor={`${listId}-q`}>
        Buscar en el calendario
      </label>
      <input
        id={`${listId}-q`}
        type="search"
        role="combobox"
        disabled={blocked}
        value={query}
        autoComplete="off"
        placeholder="Buscar…"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={showList}
        onFocus={() => {
          if (query.trim().length >= 2) setOpen(true);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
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
        className={inputClass}
      />
      {error&&<p role="alert" className="mt-1 text-xs text-[var(--destructive)]">{error}</p>}
      {showList&&!error ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Resultados"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] p-1 shadow-lg"
        >
          {pending && hits.length === 0 ? (
            <li className="px-3 py-2 text-sm text-[var(--muted)]">
              Buscando…
            </li>
          ) : hits.length === 0 ? (
            <li className="px-3 py-2 text-sm text-[var(--muted)]">
              Sin resultados
            </li>
          ) : (
            hits.map((hit, i) => (
              <li key={hit.id} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(hit)}
                  className={`flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-2 text-left ${FOCUS_RING} ${
                    i === active
                      ? "bg-[var(--muted-bg)]"
                      : "hover:bg-[var(--muted-bg)]"
                  }`}
                >
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${KIND_TAG_CLASS[hit.kind].selected}`}
                  >
                    {KIND_LABEL[hit.kind]}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--foreground)]">
                    {hit.title} · {hit.areaName}
                  </span>
                  <span className="shrink-0 text-xs text-[var(--muted)]">
                    {formatHitDate(hit.startsAt)}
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
