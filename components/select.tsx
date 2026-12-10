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
import { PendingLabel } from "@/components/button-spinner";

export type SelectOption = {
  value: string;
  label: string;
};

type SelectSize = "md" | "sm";

type SelectProps = {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  name?: string;
  id?: string;
  className?: string;
  size?: SelectSize;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-invalid"?: boolean;
  required?: boolean;
  /** Route change started from this control. Shows the shared button loader. */
  pending?: boolean;
};

const SIZE_TRIGGER: Record<SelectSize, string> = {
  md: "min-h-10 px-4 py-2 text-sm rounded-full",
  sm: "min-h-9 px-3 py-1.5 text-xs rounded-full",
};

const SIZE_OPTION: Record<SelectSize, string> = {
  md: "px-3 py-2.5 text-sm",
  sm: "px-2.5 py-2 text-xs",
};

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

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
      className="size-4 shrink-0 text-[var(--accent)]"
    >
      <path
        fillRule="evenodd"
        d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
        clipRule="evenodd"
      />
    </svg>
  );
}

type MenuPos = { top: number; left: number; width: number; maxHeight: number };

export function Select({
  options,
  value,
  defaultValue = "",
  onChange,
  placeholder = "Elegí una opción",
  disabled = false,
  name,
  id,
  className = "",
  size = "md",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-invalid": ariaInvalid,
  required = false,
  pending = false,
}: SelectProps) {
  const listId = useId();
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const current = isControlled ? value : internal;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<MenuPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedIndex = options.findIndex((o) => o.value === current);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const commit = useCallback(
    (next: string) => {
      if (!isControlled) setInternal(next);
      onChange?.(next);
      setOpen(false);
      triggerRef.current?.focus();
    },
    [isControlled, onChange],
  );

  const updatePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const maxH = 280;
    const gap = 6;
    const spaceBelow = window.innerHeight - r.bottom - gap - 8;
    const spaceAbove = r.top - gap - 8;
    const openUp = spaceBelow < 140 && spaceAbove > spaceBelow;
    const maxHeight = Math.min(maxH, Math.max(120, openUp ? spaceAbove : spaceBelow));
    const top = openUp ? r.top - maxHeight - gap : r.bottom + gap;
    setPos({
      top,
      left: r.left,
      width: Math.max(r.width, 160),
      maxHeight,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const idx = selectedIndex >= 0 ? selectedIndex : 0;
    setActive(idx);
    updatePos();
  }, [open, selectedIndex, updatePos]);

  useEffect(() => {
    if (!open) return;
    const onWin = () => updatePos();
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
      if (listRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onPtr);
    return () => document.removeEventListener("mousedown", onPtr);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-select-option="${active}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const move = (dir: 1 | -1) => {
    if (options.length === 0) return;
    setActive((i) => (i + dir + options.length) % options.length);
  };

  const onTriggerKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled || pending) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen(true);
    }
  };

  const onListKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      move(1);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      move(-1);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      setActive(options.length - 1);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const opt = options[active];
      if (opt) commit(opt.value);
      return;
    }
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const q = e.key.toLowerCase();
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(q));
      if (i >= 0) setActive(i);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("keydown", onEsc, true);
    return () => document.removeEventListener("keydown", onEsc, true);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => listRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open, pos]);

  useEffect(() => {
    if (pending) setOpen(false);
  }, [pending]);

  const triggerCls = `flex w-full min-w-0 items-center justify-between gap-2 border border-[var(--border)] bg-[var(--card)] text-left text-[var(--foreground)] outline-none transition-[background-color,opacity] duration-200 [transition-timing-function:var(--ease-out)] disabled:cursor-not-allowed disabled:opacity-60 ${SIZE_TRIGGER[size]}`;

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
        aria-busy={pending || undefined}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-invalid={ariaInvalid}
        aria-required={required || undefined}
        aria-activedescendant={
          open ? `${listId}-opt-${active}` : undefined
        }
        onClick={() => {
          if (disabled || pending) return;
          setOpen((v) => !v);
        }}
        onKeyDown={onTriggerKeyDown}
        className={triggerCls}
      >
        <span
          className={`min-w-0 truncate ${selected ? "" : "text-[var(--muted)]"}`}
        >
          {pending ? (
            <PendingLabel pending idle={selected?.label ?? placeholder} busyLabel="Cargando…" variant="muted" />
          ) : (
            selected?.label ?? placeholder
          )}
        </span>
        <Chevron open={open} />
      </button>
      {open && pos
        ? createPortal(
            <div
              ref={listRef}
              id={listId}
              role="listbox"
              tabIndex={-1}
              aria-activedescendant={`${listId}-opt-${active}`}
              onKeyDown={onListKeyDown}
              style={{
                position: "fixed",
                top: pos.top,
                left: pos.left,
                width: pos.width,
                maxHeight: pos.maxHeight,
                zIndex: 120,
              }}
              data-al-menu=""
              className="overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border)] bg-[var(--card)] p-1 shadow-lg outline-none"
            >
              {options.map((opt, i) => {
                const isSel = opt.value === current;
                const isActive = i === active;
                return (
                  <div
                    key={opt.value === "" ? `__empty-${i}` : opt.value}
                    id={`${listId}-opt-${i}`}
                    role="option"
                    aria-selected={isSel}
                    data-select-option={i}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => commit(opt.value)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-md ${SIZE_OPTION[size]} ${
                      isActive
                        ? "bg-[var(--muted-bg)] text-[var(--foreground)]"
                        : "text-[var(--foreground)]"
                    }`}
                  >
                    <span className="min-w-0 truncate">{opt.label}</span>
                    {isSel ? <CheckIcon /> : <span className="size-4 shrink-0" />}
                  </div>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
