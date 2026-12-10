"use client";
import {calendarFailureEffect} from "@/lib/al-calendario/calendar-failure";
import {CalendarAreaFilter,type CalendarAreaOption} from './calendar-area-filter';
import type {CalendarSelection} from '@/lib/al-calendario/calendar-access';
import {CalendarRequestGate} from '@/lib/al-calendario/calendar-request-state';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  deleteAlCalendarEventAction,
  listAlCalendarEventsForYearAction,
} from "@/app/actions/al-calendar-events";
import {
  WEEKDAYS,
  WEEKDAYS_COMPACT,
  daysInMonth,
  eventChipLabel,
  eventsByDayMap,
  formatTimeArt,
  isSameCalendarDay,
  monthGridCells,
  monthLabel,
  monthName,
  todayYmdInCalendarTz,
  ymd,
} from "@/components/al-calendario/calendar-month-utils";
import {
  clampDayInMonth,
  shiftYmd,
  weekEdgeYmd,
  type CalendarYmd,
} from "@/components/al-calendario/calendar-keyboard";
import { handleFocusTrap, isEditableTarget } from "@/lib/focus-trap";
import { sectionClass } from "@/lib/ui/styles";
import { CalendarSearch } from "@/components/al-calendario/calendar-search";
import { DayViewDialog } from "@/components/al-calendario/day-view-dialog";
import { EventFormDialog } from "@/components/al-calendario/event-form-dialog";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { PageHeader } from "@/components/page-header";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import { KIND_CHIP_CLASS } from "@/lib/al-calendario/calendar-kinds";
import { instantToYmd } from "@/lib/al-calendario/dates";

const FOCUS_RING =
  "outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";

function IconChevron({
  dir,
  className,
}: {
  dir: "left" | "right";
  className?: string;
}) {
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
      {dir === "left" ? (
        <path d="m15 18-6-6 6-6" />
      ) : (
        <path d="m9 18 6-6-6-6" />
      )}
    </svg>
  );
}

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

const DESKTOP_CHIP_MAX = 3;
const YEAR_RANGE = 10;
const SWIPE_MIN_PX = 56;
const WHEEL_MIN_DELTA = 12;
const WHEEL_GESTURE_IDLE_MS = 320;
const MONTH_NAV_LOCK_MS = 220;
const MONTH_ANIM_MS = 200;

function YearPicker({
  year,
  years,
  open,
  onToggle,
  onClose,
  onSelect,
}: {
  year: number;
  years: number[];
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (nextYear: number) => void;
}) {
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (boxRef.current?.contains(e.target as Node)) return;
      onClose();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const selected = boxRef.current?.querySelector<HTMLButtonElement>(
      '[role="option"][aria-selected="true"]',
    );
    selected?.focus();
  }, [open]);

  function moveYearFocus(delta: number) {
    const buttons = [
      ...(boxRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="option"]',
      ) ?? []),
    ];
    if (buttons.length === 0) return;
    const i = buttons.findIndex((b) => b === document.activeElement);
    const from = i < 0 ? years.indexOf(year) : i;
    const next = Math.max(0, Math.min(buttons.length - 1, from + delta));
    buttons[next]?.focus();
  }

  function onListKeyDown(e: ReactKeyboardEvent<HTMLUListElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      boxRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      return;
    }
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      moveYearFocus(e.key === "ArrowDown" ? 3 : 1);
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      moveYearFocus(e.key === "ArrowUp" ? -3 : -1);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      moveYearFocus(-years.length);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      moveYearFocus(years.length);
      return;
    }
    if (e.key === "Tab") {
      handleFocusTrap(e.nativeEvent, boxRef.current);
    }
  }

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={onToggle}
        className={`rounded-full px-2 py-0.5 text-lg font-semibold tracking-tight text-[var(--foreground)] hover:bg-[var(--muted-bg)] sm:text-xl ${FOCUS_RING}`}
      >
        {year}
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Elegir año"
          onKeyDown={onListKeyDown}
          className="absolute left-0 top-full z-30 mt-1 grid w-[12.5rem] grid-cols-3 gap-0.5 rounded-md border border-[var(--border)] bg-[var(--card)] p-1 shadow-lg"
        >
          {years.map((y) => {
            const selected = y === year;
            return (
              <li key={y} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => onSelect(y)}
                  className={`w-full rounded-md px-1 py-1.5 text-sm tabular-nums ${FOCUS_RING} ${
                    selected
                      ? "bg-[var(--accent)]/15 font-semibold text-[var(--accent)]"
                      : "text-[var(--foreground)] hover:bg-[var(--muted-bg)]"
                  }`}
                >
                  {y}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

type MonthGridSnap = {
  key: string;
  year: number;
  month: number;
  cells: (number | null)[];
  eventsByDay: Map<number, AlCalendarEventDTO[]>;
  selectedDay: number;
};

function monthKey(year: number, month: number) {
  return `${year}-${month}`;
}

function EventChip({
  event,
  day,
  tabIndex,
  onOpen,
}: {
  event: AlCalendarEventDTO;
  day: number;
  tabIndex: number;
  onOpen: (e: AlCalendarEventDTO, day: number) => void;
}) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [loop, setLoop] = useState({ on: false, ms: 8 });
  const label = eventChipLabel(event);
  const time = event.allDay ? null : formatTimeArt(event.startsAt);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const text = textRef.current;
    if (!wrap || !text) return;
    const update = () => {
      const overflow = text.scrollWidth > wrap.clientWidth + 1;
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      setLoop({
        on: overflow && !reduce,
        ms: Math.max(6, text.scrollWidth / 28),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [event.title, event.startsAt, event.allDay]);

  return (
    <button
      type="button"
      title={`${event.areaName} · ${label}`}
      onClick={(ev) => {
        ev.stopPropagation();
        onOpen(event, day);
      }}
      tabIndex={tabIndex}
      className={`pointer-events-auto flex w-full min-w-0 shrink-0 cursor-pointer items-center gap-1 overflow-hidden rounded border-l-2 px-0 py-1 text-left font-semibold leading-none sm:gap-1.5 sm:py-1.5 ${FOCUS_RING} ${
        KIND_CHIP_CLASS[event.kind ?? "ACTIVIDAD"]
      }`}
    >
      {time ? (
        <span className="shrink-0 text-[0.7rem] tabular-nums text-white/80 sm:text-xs">
          {time}
        </span>
      ) : null}
      <span ref={wrapRef} className="min-w-0 w-full flex-1 overflow-hidden">
        <span
          className={loop.on ? "cal-chip-marquee" : "block min-w-0"}
          style={
            loop.on
              ? ({ "--cal-chip-ms": `${loop.ms}s` } as CSSProperties)
              : undefined
          }
        >
          <span
            ref={textRef}
            className={
              loop.on
                ? "cal-chip-copy"
                : "block truncate text-[0.8rem] leading-none tracking-wide sm:text-[0.85rem]"
            }
          >
            {event.title} · {event.areaName}
          </span>
          {loop.on ? (
            <span className="cal-chip-copy" aria-hidden>
              {event.title} · {event.areaName}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}

function MonthGridBody({
  year,
  month,
  cells,
  eventsByDay,
  selectedDay,
  today,
  onOpenDay,
  onOpenEvent,
  onCreateDay,canCreate,
  className,
  inertLayer = false,
}: {
  year: number;
  month: number;
  cells: (number | null)[];
  eventsByDay: Map<number, AlCalendarEventDTO[]>;
  selectedDay: number;
  today: { y: number; m: number; d: number };
  onOpenDay: (day: number) => void;
  onOpenEvent: (e: AlCalendarEventDTO, day: number) => void;
  canCreate:boolean;
  onCreateDay: (day: number) => void;
  className?: string;
  inertLayer?: boolean;
}) {
  const weekCount = cells.length / 7;
  const label = monthLabel(year, month);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return (
    <div
      className={`absolute inset-0 grid grid-cols-7 ${className ?? ""}`}
      aria-hidden={inertLayer || undefined}
      inert={inertLayer || undefined}
      style={{
        gridTemplateRows: `repeat(${weekCount}, minmax(0, 1fr))`,
      }}
    >
        {weeks.map((week, wi) => (
          <div key={wi} role="row" className="contents">
            {week.map((d, di) => {
          const i = wi * 7 + di;
          const weekend = di >= 5;
          const selected = d != null && d === selectedDay;
          const todayCell = d != null && isSameCalendarDay(year, month, d, today);
          const dayEvents = d != null ? (eventsByDay.get(d) ?? []) : [];
          const extra = dayEvents.length - DESKTOP_CHIP_MAX;

          return (
            <div
              key={i}
              role="gridcell"
              aria-selected={d != null ? selected : undefined}
              className={`group relative min-h-0 border-b border-r border-[var(--border)]/50 ${
                weekend ? "bg-[var(--muted-bg)]/20" : "bg-[var(--background)]/40"
              } ${selected ? "bg-[var(--accent)]/[0.07]" : ""} ${
                di === 6 ? "border-r-0" : ""
              }`}
            >
              {d != null ? (
                <div className="relative flex h-full min-h-0 flex-col p-0.5 sm:p-1">
                  <button
                    type="button"
                    data-cal-day={d}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => onOpenDay(d)}
                    aria-current={todayCell ? "date" : undefined}
                    aria-label={`${d} de ${label}, ${dayEvents.length} ${dayEvents.length === 1 ? "evento" : "eventos"}`}
                    className={`absolute inset-0 z-0 rounded-[1px] hover:bg-[var(--muted-bg)]/35 ${FOCUS_RING} focus-visible:ring-inset`}
                  />
                  <div className="pointer-events-none relative z-10 flex min-h-0 flex-1 flex-col">
                    <div className="flex items-center justify-between gap-0.5">
                      <span
                        className={`inline-flex size-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums sm:size-8 sm:text-sm ${
                          todayCell
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : selected
                              ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "text-[var(--foreground)]"
                        }`}
                      >
                        {d}
                      </span>
                      {canCreate&&<button
                        type="button"
                        tabIndex={-1}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onCreateDay(d);
                        }}
                        aria-label={`Nuevo evento el ${d} de ${label}`}
                        className={`pointer-events-auto inline-flex size-6 items-center justify-center rounded-md text-[var(--muted)] opacity-100 transition hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)] lg:opacity-0 lg:group-hover:opacity-100 ${FOCUS_RING}`}
                      >
                        <IconPlus className="size-3.5" />
                      </button>}
                    </div>

                    <div className="mt-1 flex min-h-0 flex-1 flex-col gap-1 overflow-hidden">
                      {dayEvents.slice(0, DESKTOP_CHIP_MAX).map((e) => (
                        <EventChip
                          key={e.id}
                          event={e}
                          day={d}
                          tabIndex={selected ? 0 : -1}
                          onOpen={onOpenEvent}
                        />
                      ))}
                      {extra > 0 ? (
                        <button
                          type="button"
                          tabIndex={selected ? 0 : -1}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            onOpenDay(d);
                          }}
                          className={`pointer-events-auto hidden px-1 text-left text-[0.65rem] text-[var(--muted)] hover:text-[var(--foreground)] sm:block ${FOCUS_RING}`}
                        >
                          +{extra} más
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          );
            })}
          </div>
        ))}
    </div>
  );
}

function MonthGrid({
  incoming,
  outgoing,
  animating,
  today,
  onOpenDay,
  onOpenEvent,
  onCreateDay,canCreate,
}: {
  incoming: MonthGridSnap;
  outgoing: MonthGridSnap | null;
  animating: boolean;
  today: { y: number; m: number; d: number };
  onOpenDay: (day: number) => void;
  onOpenEvent: (e: AlCalendarEventDTO, day: number) => void;
  canCreate:boolean;
  onCreateDay: (day: number) => void;
}) {
  return (
    <div
      role="grid"
      aria-label={monthLabel(incoming.year, incoming.month)}
      className={`${sectionClass} flex min-h-0 flex-1 flex-col`}
    >
      <div
        role="row"
        className="grid shrink-0 grid-cols-7 border-b border-[var(--border)] bg-[var(--muted-bg)]/35"
      >
        {WEEKDAYS.map((w, i) => (
          <div
            key={w}
            role="columnheader"
            className={`px-0.5 py-1.5 text-center text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--muted)] sm:py-2 sm:text-xs ${
              i >= 5 ? "bg-[var(--muted-bg)]/40" : ""
            }`}
          >
            <span className="sm:hidden">{WEEKDAYS_COMPACT[i]}</span>
            <span className="hidden sm:inline">{w}</span>
          </div>
        ))}
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {outgoing ? (
          <MonthGridBody
            key={outgoing.key}
            year={outgoing.year}
            month={outgoing.month}
            cells={outgoing.cells}
            eventsByDay={outgoing.eventsByDay}
            selectedDay={outgoing.selectedDay}
            today={today}
            onOpenDay={onOpenDay}
            onOpenEvent={onOpenEvent}
            onCreateDay={onCreateDay} canCreate={canCreate}
            className="cal-month-layer cal-month-out z-0"
            inertLayer
          />
        ) : null}
        <MonthGridBody
          key={incoming.key}
          year={incoming.year}
          month={incoming.month}
          cells={incoming.cells}
          eventsByDay={incoming.eventsByDay}
          selectedDay={incoming.selectedDay}
          today={today}
          onOpenDay={onOpenDay}
          onOpenEvent={onOpenEvent}
          onCreateDay={onCreateDay} canCreate={canCreate}
          className={`cal-month-layer z-10 ${animating ? "cal-month-in" : ""}`}
        />
      </div>
    </div>
  );
}

export function AlCalendarioClient({
  areaOptions,canUseGeneral,canCreate,initialSelection,
  initialYear,
  initialMonth,
  initialEvents,
  loadError,
}: {
  areaOptions:CalendarAreaOption[];canUseGeneral:boolean;canCreate:boolean;initialSelection:CalendarSelection;
  initialYear: number;
  initialMonth: number;
  initialEvents: AlCalendarEventDTO[];
  loadError: string | null;
}) {
  const router = useRouter();
  const today = useMemo(() => todayYmdInCalendarTz(), []);
  const minYear = today.y - YEAR_RANGE;
  const maxYear = today.y + YEAR_RANGE;
  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = minYear; y <= maxYear; y++) years.push(y);
    return years;
  }, [minYear, maxYear]);
  const [selection,setSelection]=useState(initialSelection);
  const [calendarError,setCalendarError]=useState(loadError);
  const [blocked,setBlocked]=useState(false);
  const requestGate=useRef(new CalendarRequestGate());
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [events, setEvents] = useState(initialEvents);
  const [yearOpen, setYearOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(() =>
    initialYear === today.y && initialMonth === today.m ? today.d : 1,
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<{
    x: number;
    y: number;
    axis: "h" | "v" | null;
  } | null>(null);
  const monthNavLock = useRef(false);
  const wheelGestureLock = useRef(false);
  const wheelIdleTimer = useRef(0);

  const [dayViewOpen, setDayViewOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AlCalendarEventDTO | null>(
    null,
  );
  const [formDate, setFormDate] = useState(() =>
    ymd(
      initialYear,
      initialMonth,
      initialYear === today.y && initialMonth === today.m ? today.d : 1,
    ),
  );

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteError,setDeleteError]=useState<string|null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const denyAccess=useCallback((message:string)=>{
    requestGate.current.invalidate();setEvents([]);setCalendarError(message);setBlocked(true);setDeleteId(null);
  },[]);
  const selectionKey=JSON.stringify(selection);
  const reloadMonth=useCallback(async()=>{
    const key=`${JSON.stringify(selection)}:${year}`,token=requestGate.current.begin(key);
    try{
      const r=await listAlCalendarEventsForYearAction(year,selection);
      if(!requestGate.current.accept(token,key))return;
      if('ok' in r){setEvents(r.events);setCalendarError(null);setBlocked(false);}
      else{requestGate.current.invalidate();setEvents([]);setCalendarError(r.error);setBlocked(calendarFailureEffect(r).blockMutations);}
    }catch{if(requestGate.current.accept(token,key)){setEvents([]);setCalendarError('No pudimos cargar la agenda. Reintentá.');setBlocked(false);}}
  },[year,selection]);
  useEffect(()=>{const gate=requestGate.current;setEvents([]);void reloadMonth();return()=>gate.invalidate()},[reloadMonth]);
  function changeSelection(next:CalendarSelection){requestGate.current.invalidate();setEvents([]);setCalendarError(null);setSelection(next);}

  const goPrev = useCallback(() => {
    if (year === minYear && month === 1) return;
    const nextM = month === 1 ? 12 : month - 1;
    const nextY = month === 1 ? year - 1 : year;
    setYear(nextY);
    setMonth(nextM);
    setSelectedDay((d) => Math.min(d, daysInMonth(nextY, nextM)));
  }, [year, month, minYear]);

  const goNext = useCallback(() => {
    if (year === maxYear && month === 12) return;
    const nextM = month === 12 ? 1 : month + 1;
    const nextY = month === 12 ? year + 1 : year;
    setYear(nextY);
    setMonth(nextM);
    setSelectedDay((d) => Math.min(d, daysInMonth(nextY, nextM)));
  }, [year, month, maxYear]);

  const changeMonthByDelta = useCallback(
    (dir: -1 | 1) => {
      if (monthNavLock.current) return;
      monthNavLock.current = true;
      if (dir < 0) goPrev();
      else goNext();
      window.setTimeout(() => {
        monthNavLock.current = false;
      }, MONTH_NAV_LOCK_MS);
    },
    [goPrev, goNext],
  );

  const navigateByDelta = useCallback(
    (dir: -1 | 1) => {
      changeMonthByDelta(dir);
    },
    [changeMonthByDelta],
  );

  const dialogBlockingKeys =
    formOpen || dayViewOpen || deleteId !== null || yearOpen;
  const restoreDayFocus = useRef(false);
  const keyboardMoved = useRef(false);

  const goToYmd = useCallback(
    (next: CalendarYmd) => {
      if (next.year < minYear || next.year > maxYear) return;
      keyboardMoved.current = true;
      setYear(next.year);
      setMonth(next.month);
      setSelectedDay(next.day);
    },
    [minYear, maxYear],
  );

  const focusSelectedDay = useCallback(() => {
    const node = rootRef.current?.querySelector<HTMLElement>(
      `.cal-month-layer.z-10 [data-cal-day="${selectedDay}"]`,
    );
    node?.focus();
  }, [selectedDay]);

  useEffect(() => {
    if (!keyboardMoved.current) return;
    keyboardMoved.current = false;
    focusSelectedDay();
  }, [year, month, selectedDay, focusSelectedDay]);

  useEffect(() => {
    if (formOpen || deleteId !== null) return;
    if (!restoreDayFocus.current) return;
    restoreDayFocus.current = false;
    const t = window.requestAnimationFrame(() => focusSelectedDay());
    return () => window.cancelAnimationFrame(t);
  }, [formOpen, deleteId, focusSelectedDay]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (deleteId) return;
        if (yearOpen) {
          setYearOpen(false);
          return;
        }
        if (formOpen) {
          setFormOpen(false);
          setEditingEvent(null);
        }
        return;
      }
      if (dialogBlockingKeys || isEditableTarget(e.target) || e.altKey) return;
      if (e.metaKey || e.ctrlKey) return;

      const key = e.key;
      if (key === "ArrowLeft") {
        e.preventDefault();
        goToYmd(shiftYmd(year, month, selectedDay, -1));
        return;
      }
      if (key === "ArrowRight") {
        e.preventDefault();
        goToYmd(shiftYmd(year, month, selectedDay, 1));
        return;
      }
      if (key === "ArrowUp") {
        e.preventDefault();
        goToYmd(shiftYmd(year, month, selectedDay, -7));
        return;
      }
      if (key === "ArrowDown") {
        e.preventDefault();
        goToYmd(shiftYmd(year, month, selectedDay, 7));
        return;
      }
      if (key === "Home") {
        e.preventDefault();
        goToYmd(weekEdgeYmd(year, month, selectedDay, "start"));
        return;
      }
      if (key === "End") {
        e.preventDefault();
        goToYmd(weekEdgeYmd(year, month, selectedDay, "end"));
        return;
      }
      if (key === "PageUp") {
        e.preventDefault();
        if (e.shiftKey) {
          if (year <= minYear) return;
          goToYmd({
            year: year - 1,
            month,
            day: clampDayInMonth(year - 1, month, selectedDay),
          });
          return;
        }
        goPrev();
        keyboardMoved.current = true;
        return;
      }
      if (key === "PageDown") {
        e.preventDefault();
        if (e.shiftKey) {
          if (year >= maxYear) return;
          goToYmd({
            year: year + 1,
            month,
            day: clampDayInMonth(year + 1, month, selectedDay),
          });
          return;
        }
        goNext();
        keyboardMoved.current = true;
        return;
      }
      if (key === "t" || key === "T") {
        e.preventDefault();
        goToYmd({ year: today.y, month: today.m, day: today.d });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    deleteId,
    dialogBlockingKeys,
    formOpen,
    goNext,
    goPrev,
    goToYmd,
    maxYear,
    minYear,
    month,
    selectedDay,
    today.d,
    today.m,
    today.y,
    year,
    yearOpen,
  ]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (dialogBlockingKeys) return;
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX < WHEEL_MIN_DELTA && absY < WHEEL_MIN_DELTA) return;
      e.preventDefault();
      window.clearTimeout(wheelIdleTimer.current);
      wheelIdleTimer.current = window.setTimeout(() => {
        wheelGestureLock.current = false;
      }, WHEEL_GESTURE_IDLE_MS);
      if (wheelGestureLock.current) return;
      wheelGestureLock.current = true;
      const horizontal = absX > absY;
      navigateByDelta(
        horizontal ? (e.deltaX > 0 ? 1 : -1) : e.deltaY > 0 ? 1 : -1,
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.clearTimeout(wheelIdleTimer.current);
    };
  }, [navigateByDelta, dialogBlockingKeys]);

  const cells = useMemo(() => monthGridCells(year, month), [year, month]);
  const byDay = useMemo(
    () => eventsByDayMap(events, year, month),
    [events, year, month],
  );
  const label = monthLabel(year, month);
  const incomingSnap = useMemo<MonthGridSnap>(
    () => ({
      key: monthKey(year, month),
      year,
      month,
      cells,
      eventsByDay: byDay,
      selectedDay,
    }),
    [year, month, cells, byDay, selectedDay],
  );
  const [outgoingSnap, setOutgoingSnap] = useState<MonthGridSnap | null>(null);
  const [animating, setAnimating] = useState(false);
  const prevSnapRef = useRef(incomingSnap);
  const reduceMotionRef = useRef(false);

  useEffect(() => {
    reduceMotionRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  useLayoutEffect(() => {
    const prev = prevSnapRef.current;
    if (prev.key === incomingSnap.key) {
      prevSnapRef.current = incomingSnap;
      return;
    }
    prevSnapRef.current = incomingSnap;
    if (reduceMotionRef.current) return;
    setOutgoingSnap(prev);
    setAnimating(true);
  }, [incomingSnap]);

  useEffect(() => {
    if (!animating) return;
    const t = window.setTimeout(() => {
      setOutgoingSnap(null);
      setAnimating(false);
    }, MONTH_ANIM_MS);
    return () => window.clearTimeout(t);
  }, [animating, incomingSnap.key]);

  function selectYear(nextYear: number) {
    setYear(nextYear);
    setSelectedDay((d) => Math.min(d, daysInMonth(nextYear, month)));
    setYearOpen(false);
  }

  function onTouchStart(e: TouchEvent<HTMLDivElement>) {
    if (e.touches.length !== 1) return;
    swipeRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      axis: null,
    };
  }

  function onTouchMove(e: TouchEvent<HTMLDivElement>) {
    const s = swipeRef.current;
    if (!s || s.axis) return;
    const dx = e.touches[0].clientX - s.x;
    const dy = e.touches[0].clientY - s.y;
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
    s.axis = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
  }

  function onTouchEnd(e: TouchEvent<HTMLDivElement>) {
    const s = swipeRef.current;
    swipeRef.current = null;
    if (!s || s.axis !== "h" || dialogBlockingKeys) return;
    const x = e.changedTouches[0]?.clientX ?? s.x;
    const dx = x - s.x;
    if (Math.abs(dx) < SWIPE_MIN_PX) return;
    navigateByDelta(dx < 0 ? 1 : -1);
  }

  function openDayView(y: number, m: number, day: number) {
    if ((byDay.get(day) ?? []).length === 0) {
      openCreate(y, m, day);
      return;
    }
    restoreDayFocus.current = true;
    setYear(y);
    setMonth(m);
    setSelectedDay(day);
    setDayViewOpen(true);
  }

  function openCreate(y: number, m: number, day: number) {
    if(!canCreate||blocked)return;
    restoreDayFocus.current = true;
    setYear(y);
    setMonth(m);
    setSelectedDay(day);
    setEditingEvent(null);
    setFormDate(ymd(y, m, day));
    setFormOpen(true);
  }

  function openEdit(
    e: AlCalendarEventDTO,
    y: number,
    m: number,
    day: number,
  ) {
    restoreDayFocus.current = true;
    setYear(y);
    setMonth(m);
    setSelectedDay(day);
    setEditingEvent(e);
    setFormDate(ymd(y, m, day));
    setFormOpen(true);
  }

  function openSearchHit(e: AlCalendarEventDTO) {
    const { y, m, d } = instantToYmd(e.startsAt);
    restoreDayFocus.current = true;
    setYear(y);
    setMonth(m);
    setSelectedDay(d);
    setEditingEvent(e);
    setFormDate(ymd(y, m, d));
    setFormOpen(true);
  }

  function afterSave() {
    setFormOpen(false);
    setEditingEvent(null);
    router.refresh();
    void reloadMonth();
  }

  async function confirmDelete() {
    if(!deleteId||blocked)return;
    setDeletePending(true);setDeleteError(null);
    try{
      const r=await deleteAlCalendarEventAction(deleteId);
      if('error' in r){setDeleteError(r.error);if(calendarFailureEffect(r).blockMutations)denyAccess(r.error);return;}
      setDeleteId(null);setFormOpen(false);setEditingEvent(null);router.refresh();void reloadMonth();
    }catch{setDeleteError('No pudimos eliminar el evento. Reintentá.');}
    finally{setDeletePending(false);}
  }

  return (
    <div
      ref={rootRef}
      className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <PageHeader title="Calendario" className="flex-wrap lg:flex-nowrap [&_.header-controls]:h-auto [&_.header-controls]:w-full [&_.header-controls]:overflow-visible lg:[&_.header-controls]:w-auto" actions={<div className="w-full lg:w-80 xl:w-96"><CalendarAreaFilter selection={selection} onChange={changeSelection} areaOptions={areaOptions} canUseGeneral={canUseGeneral}/></div>} />
      <div className="flex shrink-0 items-center justify-between gap-2 pb-2 pt-1 sm:gap-3 sm:pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <YearPicker
            year={year}
            years={yearOptions}
            open={yearOpen}
            onToggle={() => setYearOpen((o) => !o)}
            onClose={() => setYearOpen(false)}
            onSelect={selectYear}
          />
          <div className="inline-flex items-center">
            <button
              type="button"
              onClick={goPrev}
              disabled={year === minYear && month === 1}
              aria-label="Mes anterior"
              className={`inline-flex size-10 items-center justify-center rounded-md text-[var(--foreground)] hover:bg-[var(--muted-bg)] disabled:opacity-30 ${FOCUS_RING}`}
            >
              <IconChevron dir="left" className="size-5" />
            </button>
            <p
              className="min-w-[6.5rem] overflow-hidden px-1 text-center text-base font-semibold capitalize sm:min-w-[7.5rem] sm:text-lg"
              aria-label={label}
            >
              <span
                key={incomingSnap.key}
                className={`inline-block ${animating ? "cal-month-label-in" : ""}`}
              >
                {monthName(year, month)}
              </span>
            </p>
            <button
              type="button"
              onClick={goNext}
              disabled={year === maxYear && month === 12}
              aria-label="Mes siguiente"
              className={`inline-flex size-10 items-center justify-center rounded-md text-[var(--foreground)] hover:bg-[var(--muted-bg)] disabled:opacity-30 ${FOCUS_RING}`}
            >
              <IconChevron dir="right" className="size-5" />
            </button>
          </div>
        </div>

        <CalendarSearch key={selectionKey} selection={selection} blocked={blocked} onDenied={denyAccess} onPick={openSearchHit} />
      </div>

      {calendarError ? (
        <p
          className="mb-2 shrink-0 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm"
          role="alert"
        >
          {calendarError}
        </p>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <MonthGrid
          incoming={incomingSnap}
          outgoing={outgoingSnap}
          animating={animating}
          today={today}
          onOpenDay={(day) => openDayView(year, month, day)}
          onOpenEvent={(e, day) => openEdit(e, year, month, day)}
          canCreate={canCreate&&!blocked}
          onCreateDay={(day) => openCreate(year, month, day)}
        />
      </div>

      <DayViewDialog
        open={dayViewOpen}
        year={year}
        month={month}
        day={selectedDay}
        events={byDay.get(selectedDay) ?? []}
        onClose={() => setDayViewOpen(false)}
        onOpenEvent={(e) => openEdit(e, year, month, selectedDay)}
        canCreate={canCreate&&!blocked}
        onCreate={() => openCreate(year, month, selectedDay)}
        locked={formOpen || deleteId !== null}
      />

      <EventFormDialog
        areaOptions={areaOptions} canUseGeneral={canUseGeneral&&canCreate} selection={selection} blocked={blocked} canCreate={canCreate} onDenied={denyAccess}
        open={formOpen}
        event={editingEvent}
        defaultDate={formDate}
        onClose={() => {
          setFormOpen(false);
          setEditingEvent(null);
        }}
        onSaved={afterSave}
        onRequestDelete={setDeleteId}
      />

      <ConfirmDeleteDialog
        open={deleteId !== null}
        onClose={() => !deletePending && setDeleteId(null)}
        onConfirm={() => void confirmDelete()}
        title="¿Eliminar este evento?"
        description="Se quita de la agenda compartida. No se puede deshacer."
        pending={deletePending}
        error={deleteError}
        titleId="al-cal-delete-title"
      />
    </div>
  );
}
