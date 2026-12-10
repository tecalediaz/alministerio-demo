"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  WEEKDAYS_COMPACT,
  daysInMonth,
  monthGridCells,
  monthName,
  pad2,
  todayYmdInCalendarTz,
  ymd,
} from "@/components/al-calendario/calendar-month-utils";

type MenuPos = { top: number; left: number; width: number; maxHeight: number };

const MENU_Z = 130;

const triggerClass =
  "flex w-full min-w-0 items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--card)] px-2.5 text-left text-sm text-[var(--foreground)] h-[var(--control-h)] disabled:cursor-not-allowed disabled:opacity-60";

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
      className={`size-4 shrink-0 text-[var(--muted)] transition-transform ${open ? "rotate-180" : ""}`}
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function NavChevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="size-4"
    >
      {dir === "left" ? (
        <path d="m15 18-6-6 6-6" />
      ) : (
        <path d="m9 18 6-6-6-6" />
      )}
    </svg>
  );
}

function placeMenu(
  trigger: DOMRect,
  minWidth: number,
  maxH: number,
  minSpace: number,
): MenuPos {
  const gap = 6;
  const width = Math.min(
    Math.max(trigger.width, minWidth),
    window.innerWidth - 16,
  );
  const left = Math.min(
    Math.max(8, trigger.left),
    Math.max(8, window.innerWidth - width - 8),
  );
  const spaceBelow = window.innerHeight - trigger.bottom - gap - 8;
  const spaceAbove = trigger.top - gap - 8;
  const openUp = spaceBelow < minSpace && spaceAbove > spaceBelow;
  const maxHeight = Math.min(maxH, Math.max(160, openUp ? spaceAbove : spaceBelow));
  const top = openUp ? trigger.top - maxHeight - gap : trigger.bottom + gap;
  return { top, left, width, maxHeight };
}

function useFixedMenu(
  open: boolean,
  onClose: () => void,
  minWidth: number,
  maxH: number,
  minSpace: number,
) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<MenuPos | null>(null);

  const updatePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    setPos(placeMenu(el.getBoundingClientRect(), minWidth, maxH, minSpace));
  }, [maxH, minSpace, minWidth]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    updatePos();
  }, [open, updatePos]);

  useEffect(() => {
    if (!open) return;
    const onWin = (event: Event) => {
      // Scrolling an option column does not move the trigger.
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      updatePos();
    };
    window.addEventListener("resize", onWin);
    window.addEventListener("scroll", onWin, true);
    return () => {
      window.removeEventListener("resize", onWin);
      window.removeEventListener("scroll", onWin, true);
    };
  }, [open, updatePos]);

  useEffect(() => {
    if (!open) return;
    const onPtr = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
      onClose();
    };
    document.addEventListener("mousedown", onPtr);
    return () => document.removeEventListener("mousedown", onPtr);
  }, [open, onClose]);

  return { triggerRef, menuRef, pos };
}

function parseYmd(value: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

function formatDateLabel(value: string): string {
  const p = parseYmd(value);
  if (!p) return "";
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(p.y, p.m - 1, p.d)));
}

function shiftMonth(year: number, month: number, delta: number): { y: number; m: number } {
  const d = new Date(year, month - 1 + delta, 1);
  return { y: d.getFullYear(), m: d.getMonth() + 1 };
}

type DatePickerProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  placeholder?: string;
  compact?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

export function DatePicker({
  value,
  defaultValue = "",
  onChange,
  name,
  id,
  disabled = false,
  required = false,
  className = "",
  placeholder = "Elegí una fecha",
  compact = false,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: DatePickerProps) {
  const listId = useId();
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const current = isControlled ? value : internal;
  const [open, setOpen] = useState(false);
  const closeMenu = useCallback(() => setOpen(false), []);
  const parsed = parseYmd(current);
  const today = todayYmdInCalendarTz();
  const [view, setView] = useState(() =>
    parsed ? { y: parsed.y, m: parsed.m } : { y: today.y, m: today.m },
  );
  const { triggerRef, menuRef, pos } = useFixedMenu(open, closeMenu, 288, 380, 240);

  useEffect(() => {
    if (!open) return;
    const next = parseYmd(current);
    const t = todayYmdInCalendarTz();
    setView(next ? { y: next.y, m: next.m } : { y: t.y, m: t.m });
  }, [open, current]);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, [triggerRef]);

  const commit = useCallback(
    (next: string) => {
      if (!isControlled) setInternal(next);
      onChange?.(next);
      setOpen(false);
      triggerRef.current?.focus();
    },
    [isControlled, onChange, triggerRef],
  );

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    document.addEventListener("keydown", onEsc, true);
    return () => document.removeEventListener("keydown", onEsc, true);
  }, [open, close]);

  useLayoutEffect(() => {
    if (!open || !pos) return;
    const selected = menuRef.current?.querySelector<HTMLElement>(
      '[aria-selected="true"] button, [aria-current="date"]',
    );
    (selected ?? menuRef.current)?.focus();
  }, [menuRef, open, pos, current]);

  const cells = monthGridCells(view.y, view.m);
  const label = compact && parseYmd(current) ? current.split("-").reverse().join("/") : formatDateLabel(current);

  const moveDay = (delta: number) => {
    const base = parsed ?? { y: view.y, m: view.m, d: 1 };
    const dt = new Date(base.y, base.m - 1, base.d + delta);
    const next = ymd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    if (!isControlled) setInternal(next);
    onChange?.(next);
    setView({ y: dt.getFullYear(), m: dt.getMonth() + 1 });
  };

  const onMenuKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveDay(-1);
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      moveDay(1);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      moveDay(-7);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveDay(7);
      return;
    }
    if (e.key === "PageUp") {
      e.preventDefault();
      setView((v) => shiftMonth(v.y, v.m, -1));
      return;
    }
    if (e.key === "PageDown") {
      e.preventDefault();
      setView((v) => shiftMonth(v.y, v.m, 1));
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (parsed) commit(ymd(parsed.y, parsed.m, parsed.d));
    }
  };

  return (
    <div className={`min-w-0 ${className}`.trim()}>
      {name ? (
        <input type="hidden" name={name} value={current} required={required} />
      ) : null}
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
        }}
        className={compact ? triggerClass.replace("px-4", "px-2 sm:px-4").replace("text-sm", "text-xs sm:text-sm").replace("gap-2", "gap-1 sm:gap-2") : triggerClass}
      >
        <span className={`min-w-0 truncate ${label ? "" : "text-[var(--muted)]"}`}>
          {label || placeholder}
        </span>
        <Chevron open={open} />
      </button>
      {open && pos
        ? createPortal(
            <div
              ref={menuRef}
              id={listId}
              role="dialog"
              aria-label="Calendario"
              tabIndex={-1}
              data-al-menu=""
              onKeyDown={onMenuKeyDown}
              style={{
                position: "fixed",
                top: pos.top,
                left: pos.left,
                width: pos.width,
                maxHeight: pos.maxHeight,
                zIndex: MENU_Z,
              }}
              className="overflow-y-auto overscroll-contain rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 shadow-[var(--shadow-md)] outline-none"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-label="Mes anterior"
                  onClick={() => setView((v) => shiftMonth(v.y, v.m, -1))}
                  className="inline-flex size-8 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)]"
                >
                  <NavChevron dir="left" />
                </button>
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  <span className="capitalize">{monthName(view.y, view.m)}</span>{" "}
                  {view.y}
                </p>
                <button
                  type="button"
                  aria-label="Mes siguiente"
                  onClick={() => setView((v) => shiftMonth(v.y, v.m, 1))}
                  className="inline-flex size-8 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)]"
                >
                  <NavChevron dir="right" />
                </button>
              </div>
              <div className="mb-1 grid grid-cols-7" aria-hidden>
                {WEEKDAYS_COMPACT.map((w) => (
                  <span
                    key={w}
                    className="py-1 text-center text-[11px] font-medium text-[var(--muted)]"
                  >
                    {w}
                  </span>
                ))}
              </div>
              <div role="grid" aria-label={`${monthName(view.y, view.m)} ${view.y}`} className="grid grid-cols-7">
                {cells.map((d, i) => {
                  if (d == null) {
                    return <div key={`e-${i}`} role="presentation" className="size-9" />;
                  }
                  const selected =
                    parsed != null &&
                    parsed.y === view.y &&
                    parsed.m === view.m &&
                    parsed.d === d;
                  const isToday =
                    today.y === view.y && today.m === view.m && today.d === d;
                  return (
                    <div key={d} role="gridcell" aria-selected={selected} className="flex justify-center">
                      <button
                        type="button"
                        tabIndex={selected ? 0 : -1}
                        aria-current={isToday ? "date" : undefined}
                        onClick={() => commit(ymd(view.y, view.m, d))}
                        className={`inline-flex size-9 items-center justify-center rounded-md text-sm tabular-nums ${
                          isToday
                            ? "bg-[var(--accent)] font-semibold text-[var(--accent-fg)]"
                            : selected
                              ? "bg-[var(--accent)]/15 font-semibold text-[var(--accent)]"
                              : "text-[var(--foreground)] hover:bg-[var(--muted-bg)]"
                        }`}
                      >
                        {d}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function onListboxNav(e: ReactKeyboardEvent<HTMLElement>) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") {
    return;
  }
  e.preventDefault();
  const buttons = [
    ...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]'),
  ];
  if (buttons.length === 0) return;
  const i = buttons.findIndex((b) => b === document.activeElement);
  let next = 0;
  if (e.key === "ArrowDown") next = Math.min(buttons.length - 1, (i < 0 ? -1 : i) + 1);
  else if (e.key === "ArrowUp") next = Math.max(0, i < 0 ? 0 : i - 1);
  else if (e.key === "End") next = buttons.length - 1;
  buttons[next]?.focus();
}

const HOURS = Array.from({ length: 24 }, (_, i) => pad2(i));
const MINUTE_STEP = 5;

function minuteOptions(currentMinute: string | null): string[] {
  const base = Array.from({ length: 60 / MINUTE_STEP }, (_, i) =>
    pad2(i * MINUTE_STEP),
  );
  if (currentMinute && !base.includes(currentMinute)) {
    return [...base, currentMinute].toSorted();
  }
  return base;
}

function parseHm(value: string): { h: string; m: string } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return { h: match[1], m: match[2] };
}

type TimePickerProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  clearable?: boolean;
  className?: string;
  placeholder?: string;
  compact?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

export function TimePicker({
  value,
  defaultValue = "",
  onChange,
  name,
  id,
  disabled = false,
  required = false,
  clearable = false,
  className = "",
  placeholder = "Elegí una hora",
  compact = false,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: TimePickerProps) {
  const listId = useId();
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const current = isControlled ? value : internal;
  const [open, setOpen] = useState(false);
  const closeMenu = useCallback(() => setOpen(false), []);
  const parsed = parseHm(current);
  const [hour, setHour] = useState(parsed?.h ?? "09");
  const { triggerRef, menuRef, pos } = useFixedMenu(open, closeMenu, 168, 280, 180);
  const hourColRef = useRef<HTMLDivElement>(null);
  const minColRef = useRef<HTMLDivElement>(null);
  const menuReady = pos !== null;

  useEffect(() => {
    if (!open) return;
    const next = parseHm(current);
    setHour(next?.h ?? "09");
  }, [open, current]);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, [triggerRef]);

  const commit = useCallback(
    (next: string) => {
      if (!isControlled) setInternal(next);
      onChange?.(next);
      setOpen(false);
      triggerRef.current?.focus();
    },
    [isControlled, onChange, triggerRef],
  );

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    document.addEventListener("keydown", onEsc, true);
    return () => document.removeEventListener("keydown", onEsc, true);
  }, [open, close]);

  useEffect(() => {
    if (!open || !menuReady) return;
    const t = window.setTimeout(() => {
      const selectedHour = hourColRef.current?.querySelector<HTMLElement>(
        '[aria-selected="true"]',
      );
      selectedHour?.focus({ preventScroll: true });
      for (const column of [hourColRef.current, minColRef.current]) {
        const selected = column?.querySelector<HTMLElement>('[aria-selected="true"]');
        if (column && selected) {
          column.scrollTop += selected.getBoundingClientRect().top - column.getBoundingClientRect().top
            - (column.clientHeight - selected.offsetHeight) / 2;
        }
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [open, menuReady]);

  const minutes = minuteOptions(parsed?.m ?? null);
  const display = parsed ? `${parsed.h}:${parsed.m}` : "";

  const pickHour = (h: string) => {
    setHour(h);
    const m = parsed?.m ?? "00";
    const next = `${h}:${m}`;
    if (!isControlled) setInternal(next);
    onChange?.(next);
  };

  const pickMinute = (m: string) => {
    commit(`${hour}:${m}`);
  };

  return (
    <div className={`min-w-0 ${className}`.trim()}>
      {name ? (
        <input type="hidden" name={name} value={current} required={required} />
      ) : null}
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
        }}
        className={compact ? triggerClass.replace("px-4", "px-2 sm:px-4").replace("text-sm", "text-xs sm:text-sm").replace("gap-2", "gap-1 sm:gap-2") : triggerClass}
      >
        <span
          className={`min-w-0 truncate tabular-nums ${display ? "" : "text-[var(--muted)]"}`}
        >
          {display || placeholder}
        </span>
        <Chevron open={open} />
      </button>
      {open && pos
        ? createPortal(
            <div
              ref={menuRef}
              id={listId}
              role="dialog"
              aria-label="Elegir hora"
              tabIndex={-1}
              data-al-menu=""
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  close();
                }
              }}
              style={{
                position: "fixed",
                top: pos.top,
                left: pos.left,
                width: pos.width,
                maxHeight: pos.maxHeight,
                zIndex: MENU_Z,
              }}
              className="flex flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-md)] outline-none"
            >
              <div className="grid min-h-0 flex-1 grid-cols-2">
                <div
                  ref={hourColRef}
                  role="listbox"
                  aria-label="Hora"
                  tabIndex={-1}
                  onKeyDown={onListboxNav}
                  className="max-h-56 overflow-y-auto overscroll-contain border-r border-[var(--border)] p-1"
                >
                  {HOURS.map((h) => {
                    const selected = h === hour;
                    return (
                      <button
                        key={h}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => pickHour(h)}
                        className={`flex w-full items-center justify-center rounded-md px-2 py-1.5 text-sm tabular-nums ${
                          selected
                            ? "bg-[var(--accent)]/15 font-semibold text-[var(--accent)]"
                            : "text-[var(--foreground)] hover:bg-[var(--muted-bg)]"
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>
                <div
                  ref={minColRef}
                  role="listbox"
                  aria-label="Minutos"
                  tabIndex={-1}
                  onKeyDown={onListboxNav}
                  className="max-h-56 overflow-y-auto overscroll-contain p-1"
                >
                  {minutes.map((m) => {
                    const selected = parsed?.h === hour && parsed.m === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => pickMinute(m)}
                        className={`flex w-full items-center justify-center rounded-md px-2 py-1.5 text-sm tabular-nums ${
                          selected
                            ? "bg-[var(--accent)]/15 font-semibold text-[var(--accent)]"
                            : "text-[var(--foreground)] hover:bg-[var(--muted-bg)]"
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
              {clearable ? (
                <button
                  type="button"
                  onClick={() => commit("")}
                  className="border-t border-[var(--border)] px-3 py-2 text-center text-xs font-medium text-[var(--muted)] hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)]"
                >
                  Sin hora
                </button>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

type DatetimeLocalPickerProps = {
  id?: string;
  name: string;
  defaultValue: string;
  disabled?: boolean;
  required?: boolean;
  dateAriaLabel?: string;
  timeAriaLabel?: string;
};

/** Combina fecha + hora en `YYYY-MM-DDTHH:mm` para forms que antes usaban datetime-local. */
export function DatetimeLocalPicker({
  id,
  name,
  defaultValue,
  disabled = false,
  required = false,
  dateAriaLabel = "Fecha",
  timeAriaLabel = "Hora",
}: DatetimeLocalPickerProps) {
  const [date, setDate] = useState(() => defaultValue.slice(0, 10));
  const [time, setTime] = useState(() => defaultValue.slice(11, 16));
  const combined = date && time ? `${date}T${time}` : "";

  return (
    <div className="mt-1.5 grid gap-3 sm:grid-cols-2">
      <DatePicker
        id={id ? `${id}-date` : undefined}
        value={date}
        onChange={setDate}
        disabled={disabled}
        required={required}
        aria-label={dateAriaLabel}
      />
      <TimePicker
        id={id ? `${id}-time` : undefined}
        value={time}
        onChange={setTime}
        disabled={disabled}
        required={required}
        aria-label={timeAriaLabel}
      />
      <input type="hidden" name={name} value={combined} required={required} />
    </div>
  );
}
