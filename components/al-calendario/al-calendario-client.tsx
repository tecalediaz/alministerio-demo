"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type TouchEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  deleteAlCalendarEventAction,
  listAlCalendarEventsForYearAction,
} from "@/app/actions/al-calendar-events";
import {
  CalendarAreaFilter,
  type CalendarAreaOption,
} from "@/components/al-calendario/calendar-area-filter";
import {
  clampDayInMonth,
  shiftYmd,
  weekEdgeYmd,
  type CalendarYmd,
} from "@/components/al-calendario/calendar-keyboard";
import {
  dayHeading,
  daysInMonth,
  eventsByDayMap,
  monthGridCells,
  monthName,
  todayYmdInCalendarTz,
  ymd,
} from "@/components/al-calendario/calendar-month-utils";
import { CalendarSearch } from "@/components/al-calendario/calendar-search";
import { DayEventList } from "@/components/al-calendario/day-event-list";
import { EventDialog } from "@/components/al-calendario/event-dialog";
import { MonthGrid } from "@/components/al-calendario/month-grid";
import { ButtonSpinner } from "@/components/button-spinner";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Select } from "@/components/select";
import { Dialog } from "@/components/ui/dialog";
import { IconChevronLeft, IconChevronRight, IconPlus } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";
import type { CalendarSelection } from "@/lib/al-calendario/calendar-access";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import { calendarFailureEffect } from "@/lib/al-calendario/calendar-failure";
import { CalendarRequestGate } from "@/lib/al-calendario/calendar-request-state";
import { instantToYmd } from "@/lib/al-calendario/dates";
import { isEditableTarget } from "@/lib/focus-trap";

const YEAR_RANGE = 10;
const SWIPE_MIN_PX = 56;
/** Entre 768 y 1279 px el día se abre como panel; más ancho va en columna fija y en celular debajo de la grilla. */
const DAY_DIALOG_QUERY = "(min-width: 768px) and (max-width: 1279.98px)";

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** No robar las flechas a menús, listas y controles con desplegable. */
function isWidgetTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      "[aria-haspopup], [role='listbox'], [role='option'], [role='menu'], [role='dialog'], [data-al-menu]",
    ),
  );
}

export function AlCalendarioClient({
  areaOptions,
  canUseGeneral,
  canCreate,
  initialSelection,
  initialYear,
  initialMonth,
  initialEvents,
  loadError,
}: {
  areaOptions: CalendarAreaOption[];
  canUseGeneral: boolean;
  canCreate: boolean;
  initialSelection: CalendarSelection;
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
    const years: { value: string; label: string }[] = [];
    for (let y = minYear; y <= maxYear; y++) years.push({ value: String(y), label: String(y) });
    return years;
  }, [minYear, maxYear]);

  const [selection, setSelection] = useState(initialSelection);
  const [calendarError, setCalendarError] = useState(loadError);
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const requestGate = useRef(new CalendarRequestGate());
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [events, setEvents] = useState(initialEvents);
  const [selectedDay, setSelectedDay] = useState(() =>
    initialYear === today.y && initialMonth === today.m ? today.d : 1,
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<{ x: number; y: number; axis: "h" | "v" | null } | null>(null);

  const [dayDialogOpen, setDayDialogOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AlCalendarEventDTO | null>(null);
  const [formDate, setFormDate] = useState(() =>
    ymd(
      initialYear,
      initialMonth,
      initialYear === today.y && initialMonth === today.m ? today.d : 1,
    ),
  );

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  // El panel "Día" como diálogo solo existe en tablet; si la ventana cambia de tamaño, se cierra.
  useEffect(() => {
    const mq = window.matchMedia(DAY_DIALOG_QUERY);
    const onChange = () => {
      if (!mq.matches) setDayDialogOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const denyAccess = useCallback((message: string) => {
    requestGate.current.invalidate();
    setEvents([]);
    setLoading(false);
    setCalendarError(message);
    setBlocked(true);
    setDeleteId(null);
  }, []);

  const selectionKey = JSON.stringify(selection);

  const reloadMonth = useCallback(async () => {
    const key = `${JSON.stringify(selection)}:${year}`;
    const token = requestGate.current.begin(key);
    setLoading(true);
    try {
      const r = await listAlCalendarEventsForYearAction(year, selection);
      if (!requestGate.current.accept(token, key)) return;
      setLoading(false);
      if ("ok" in r) {
        setEvents(r.events);
        setCalendarError(null);
        setBlocked(false);
      } else {
        requestGate.current.invalidate();
        setEvents([]);
        setCalendarError(r.error);
        setBlocked(calendarFailureEffect(r).blockMutations);
      }
    } catch {
      if (requestGate.current.accept(token, key)) {
        setLoading(false);
        setEvents([]);
        setCalendarError("No pudimos cargar la agenda. Probá de nuevo.");
        setBlocked(false);
      }
    }
  }, [year, selection]);

  useEffect(() => {
    const gate = requestGate.current;
    setEvents([]);
    void reloadMonth();
    return () => gate.invalidate();
  }, [reloadMonth]);

  function changeSelection(next: CalendarSelection) {
    requestGate.current.invalidate();
    setEvents([]);
    setCalendarError(null);
    setSelection(next);
  }

  const atFirstMonth = year === minYear && month === 1;
  const atLastMonth = year === maxYear && month === 12;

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

  const anyDialogOpen = formOpen || dayDialogOpen || deleteId !== null;
  const keyboardMoved = useRef(false);

  const goToYmd = useCallback(
    (next: CalendarYmd, fromKeyboard = true) => {
      if (next.year < minYear || next.year > maxYear) return;
      keyboardMoved.current = fromKeyboard;
      setYear(next.year);
      setMonth(next.month);
      setSelectedDay(next.day);
    },
    [minYear, maxYear],
  );

  // Tras moverse con el teclado, el foco sigue al día seleccionado.
  useEffect(() => {
    if (!keyboardMoved.current) return;
    keyboardMoved.current = false;
    rootRef.current
      ?.querySelector<HTMLElement>(`[data-cal-day="${selectedDay}"]`)
      ?.focus();
  }, [year, month, selectedDay]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyDialogOpen || e.altKey || e.metaKey || e.ctrlKey) return;
      if (isEditableTarget(e.target) || isWidgetTarget(e.target)) return;

      const key = e.key;
      if (key === "ArrowLeft") {
        e.preventDefault();
        goToYmd(shiftYmd(year, month, selectedDay, -1));
      } else if (key === "ArrowRight") {
        e.preventDefault();
        goToYmd(shiftYmd(year, month, selectedDay, 1));
      } else if (key === "ArrowUp") {
        e.preventDefault();
        goToYmd(shiftYmd(year, month, selectedDay, -7));
      } else if (key === "ArrowDown") {
        e.preventDefault();
        goToYmd(shiftYmd(year, month, selectedDay, 7));
      } else if (key === "Home") {
        e.preventDefault();
        goToYmd(weekEdgeYmd(year, month, selectedDay, "start"));
      } else if (key === "End") {
        e.preventDefault();
        goToYmd(weekEdgeYmd(year, month, selectedDay, "end"));
      } else if (key === "PageUp" || key === "PageDown") {
        e.preventDefault();
        const dir = key === "PageUp" ? -1 : 1;
        if (e.shiftKey) {
          const nextYear = year + dir;
          goToYmd({
            year: nextYear,
            month,
            day: clampDayInMonth(nextYear, month, selectedDay),
          });
          return;
        }
        keyboardMoved.current = true;
        if (dir < 0) goPrev();
        else goNext();
      } else if (key === "t" || key === "T") {
        e.preventDefault();
        goToYmd({ year: today.y, month: today.m, day: today.d });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [anyDialogOpen, goNext, goPrev, goToYmd, month, selectedDay, today, year]);

  const cells = useMemo(() => monthGridCells(year, month), [year, month]);
  const byDay = useMemo(() => eventsByDayMap(events, year, month), [events, year, month]);
  const dayEvents = byDay.get(selectedDay) ?? [];
  const heading = capitalize(dayHeading(year, month, selectedDay));
  const canCreateNow = canCreate && !blocked;
  const emptyHint = canCreateNow
    ? "Usá «Nuevo evento» para agendar algo en esta fecha."
    : undefined;
  const dayCount =
    dayEvents.length === 0
      ? "Sin eventos"
      : dayEvents.length === 1
        ? "1 evento"
        : `${dayEvents.length} eventos`;

  function selectYear(nextYear: number) {
    setYear(nextYear);
    setSelectedDay((d) => Math.min(d, daysInMonth(nextYear, month)));
  }

  // Deslizar horizontal sobre la grilla cambia de mes (táctil).
  function onTouchStart(e: TouchEvent<HTMLDivElement>) {
    if (e.touches.length !== 1) return;
    swipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, axis: null };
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
    if (!s || s.axis !== "h" || anyDialogOpen) return;
    const dx = (e.changedTouches[0]?.clientX ?? s.x) - s.x;
    if (Math.abs(dx) < SWIPE_MIN_PX) return;
    if (dx < 0) goNext();
    else goPrev();
  }

  function selectDay(day: number) {
    setSelectedDay(day);
    if (window.matchMedia(DAY_DIALOG_QUERY).matches) setDayDialogOpen(true);
  }

  function openCreate(day: number) {
    if (!canCreateNow) return;
    setDayDialogOpen(false);
    setSelectedDay(day);
    setEditingEvent(null);
    setFormDate(ymd(year, month, day));
    setFormOpen(true);
  }

  function openEvent(e: AlCalendarEventDTO, day: number) {
    setDayDialogOpen(false);
    setSelectedDay(day);
    setEditingEvent(e);
    setFormDate(ymd(year, month, day));
    setFormOpen(true);
  }

  function openSearchHit(e: AlCalendarEventDTO) {
    const { y, m, d } = instantToYmd(e.startsAt);
    if (y >= minYear && y <= maxYear) {
      setYear(y);
      setMonth(m);
      setSelectedDay(d);
    }
    setDayDialogOpen(false);
    setEditingEvent(e);
    setFormDate(ymd(y, m, d));
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingEvent(null);
  }

  function afterSave() {
    closeForm();
    router.refresh();
    void reloadMonth();
  }

  async function confirmDelete() {
    if (!deleteId || blocked) return;
    setDeletePending(true);
    setDeleteError(null);
    try {
      const r = await deleteAlCalendarEventAction(deleteId);
      if ("error" in r) {
        setDeleteError(r.error);
        if (calendarFailureEffect(r).blockMutations) denyAccess(r.error);
        return;
      }
      setDeleteId(null);
      closeForm();
      router.refresh();
      void reloadMonth();
    } catch {
      setDeleteError("No pudimos eliminar el evento. Probá de nuevo.");
    } finally {
      setDeletePending(false);
    }
  }

  const newDayButton = canCreateNow ? (
    <button type="button" onClick={() => openCreate(selectedDay)} className="btn btn-secondary w-full">
      <IconPlus />
      Nuevo evento este día
    </button>
  ) : null;

  return (
    <div ref={rootRef} className="flex h-full min-h-0 w-full flex-1 flex-col">
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 pb-3">
        <h1 className="page-title mr-auto md:mr-1">Calendario</h1>

        {canCreate ? (
          <button
            type="button"
            disabled={blocked}
            onClick={() => openCreate(selectedDay)}
            className="btn btn-primary md:order-last"
          >
            <IconPlus />
            <ShortLabel long="Nuevo evento" short="Nuevo" />
          </button>
        ) : null}

        <div className="flex w-full items-center gap-1 md:w-auto">
          <button
            type="button"
            onClick={() => goToYmd({ year: today.y, month: today.m, day: today.d }, false)}
            className="btn btn-secondary mr-1"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={goPrev}
            disabled={atFirstMonth}
            aria-label="Mes anterior"
            title="Mes anterior"
            className="btn btn-ghost btn-icon"
          >
            <IconChevronLeft size={18} />
          </button>
          <p
            className="min-w-[5.75rem] text-center text-sm font-semibold"
            aria-live="polite"
          >
            {capitalize(monthName(year, month))}
          </p>
          <Select
            aria-label="Año"
            value={String(year)}
            onChange={(v) => selectYear(Number(v))}
            options={yearOptions}
            className="w-[5.5rem]"
          />
          <button
            type="button"
            onClick={goNext}
            disabled={atLastMonth}
            aria-label="Mes siguiente"
            title="Mes siguiente"
            className="btn btn-ghost btn-icon"
          >
            <IconChevronRight size={18} />
          </button>
          {loading ? (
            <span className="ml-1 flex items-center" role="status">
              <ButtonSpinner variant="muted" />
              <span className="sr-only">Cargando eventos</span>
            </span>
          ) : null}
        </div>

        <div className="flex w-full min-w-0 items-center gap-2 md:w-auto md:flex-1 md:basis-[24rem] md:justify-end">
          <CalendarSearch
            key={selectionKey}
            selection={selection}
            blocked={blocked}
            onDenied={denyAccess}
            onPick={openSearchHit}
            className="flex-1 md:max-w-xs"
          />
          <CalendarAreaFilter
            selection={selection}
            onChange={changeSelection}
            areaOptions={areaOptions}
            canUseGeneral={canUseGeneral}
            className="w-[10.5rem] shrink-0 sm:w-52"
          />
        </div>
      </header>

      {calendarError ? (
        <div className="banner banner-warning mb-3 shrink-0 flex-wrap items-center" role="alert">
          <p className="min-w-0 flex-1 basis-48">{calendarError}</p>
          <button
            type="button"
            disabled={loading}
            onClick={() => void reloadMonth()}
            className="btn btn-secondary btn-sm"
          >
            Reintentar
          </button>
        </div>
      ) : null}
      {canCreate && blocked ? (
        <p className="field-help -mt-1 mb-3 shrink-0">
          No se pueden crear ni editar eventos hasta que se verifique tu acceso.
        </p>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col gap-3 xl:flex-row">
        <div
          className="flex min-h-0 min-w-0 flex-col max-md:shrink-0 md:flex-1"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <MonthGrid
            year={year}
            month={month}
            cells={cells}
            eventsByDay={byDay}
            selectedDay={selectedDay}
            today={today}
            onSelectDay={selectDay}
            onOpenEvent={openEvent}
          />
        </div>

        {/* Día seleccionado: debajo de la grilla en celular, columna fija desde 1280 px. */}
        <section
          aria-label={`Eventos del ${heading}`}
          className="card flex min-h-0 flex-1 flex-col overflow-hidden md:hidden xl:flex xl:w-80 xl:flex-none"
        >
          <div className="card-head shrink-0">
            <div className="min-w-0">
              <h2 className="section-title truncate">{heading}</h2>
              <p className="text-[13px] text-[var(--muted)]">{dayCount}</p>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <DayEventList
              events={dayEvents}
              loading={loading}
              emptyHint={emptyHint}
              onOpenEvent={(e) => openEvent(e, selectedDay)}
            />
          </div>
          {newDayButton ? (
            <div className="shrink-0 border-t border-[var(--border-soft)] p-3 max-xl:hidden">
              {newDayButton}
            </div>
          ) : null}
        </section>
      </div>

      <Dialog
        open={dayDialogOpen && !formOpen && deleteId === null}
        onClose={() => setDayDialogOpen(false)}
        title={heading}
        description={dayCount}
        variant="panel"
        footer={newDayButton ?? undefined}
      >
        <div className="-m-4">
          <DayEventList
            events={dayEvents}
            loading={loading}
            emptyHint={emptyHint}
            onOpenEvent={(e) => openEvent(e, selectedDay)}
          />
        </div>
      </Dialog>

      <EventDialog
        areaOptions={areaOptions}
        canUseGeneral={canUseGeneral && canCreate}
        selection={selection}
        blocked={blocked}
        canCreate={canCreate}
        onDenied={denyAccess}
        open={formOpen}
        suspended={deleteId !== null}
        event={editingEvent}
        defaultDate={formDate}
        onClose={closeForm}
        onSaved={afterSave}
        onRequestDelete={(id) => {
          setDeleteError(null);
          setDeleteId(id);
        }}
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
