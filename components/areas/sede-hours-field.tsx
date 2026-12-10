"use client";

import { useState } from "react";
import { TimePicker } from "@/components/datetime-pickers";
import { btnGhost, labelClass } from "@/lib/ui/styles";
import {
  formatSedeHours,
  parseSedeHours,
  sedeHoursError,
  type SedeHoursBlock,
} from "@/lib/sede-hours";

const DAYS = [
  { id: 1, short: "Lun", name: "lunes" },
  { id: 2, short: "Mar", name: "martes" },
  { id: 3, short: "Mié", name: "miércoles" },
  { id: 4, short: "Jue", name: "jueves" },
  { id: 5, short: "Vie", name: "viernes" },
  { id: 6, short: "Sáb", name: "sábado" },
  { id: 0, short: "Dom", name: "domingo" },
] as const;

const EMPTY_BLOCK: SedeHoursBlock = { days: [], start: "08:00", end: "16:00" };

function sortDays(days: number[]) {
  return [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
}

function ShiftRange({
  id,
  index,
  shift = "first",
  label,
  start,
  end,
  disabled,
  onChange,
}: {
  id: string;
  index: number;
  shift?: "first" | "second";
  label: string;
  start: string;
  end: string;
  disabled: boolean;
  onChange: (start: string, end: string) => void;
}) {
  const startId = `${id}-${index}-${shift}-start`;
  const endId = `${id}-${index}-${shift}-end`;
  return (
    <div className="mt-4">
      <p className={labelClass}>{label}</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end">
        <div className="min-w-0">
          <label htmlFor={startId} className={labelClass}>Desde</label>
          <TimePicker compact id={startId} className="mt-2" disabled={disabled} value={start} onChange={(next) => onChange(next, end)} />
        </div>
        <span className="hidden pb-2 text-sm text-[var(--muted)] sm:block" aria-hidden>a</span>
        <div className="min-w-0">
          <label htmlFor={endId} className={labelClass}>Hasta</label>
          <TimePicker compact id={endId} className="mt-2" disabled={disabled} value={end} onChange={(next) => onChange(start, next)} />
        </div>
      </div>
    </div>
  );
}

export function SedeHoursField({
  id,
  initial,
  disabled,
  error,
}: {
  id: string;
  initial: string;
  disabled: boolean;
  error?: string;
}) {
  const parsed = parseSedeHours(initial);
  const [blocks, setBlocks] = useState<SedeHoursBlock[]>(parsed.blocks.length ? parsed.blocks : [{ ...EMPTY_BLOCK }]);
  const [edited, setEdited] = useState(false);
  const active = blocks.filter((block) => block.days.length > 0);
  const liveError = sedeHoursError(active);
  const stored = !edited && parsed.legacy ? parsed.legacy : formatSedeHours(active);

  function update(index: number, next: SedeHoursBlock) {
    setEdited(true);
    setBlocks((current) => current.map((block, blockIndex) => (blockIndex === index ? next : block)));
  }

  return (
    <div className="col-span-full min-w-0">
      <input type="hidden" name="hours" value={stored} />
      <p id={id} className={labelClass}>Días y horarios de atención</p>
      <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
        Activá los días en los que atiende el área. Las horas son de Argentina.
      </p>
      {parsed.legacy && !edited ? (
        <p className="mt-3 text-sm text-[var(--muted)]">Horario cargado antes: “{parsed.legacy}”. Al activar un día, se reemplaza.</p>
      ) : null}
      <div className="mt-4 space-y-4">
        {blocks.map((block, index) => (
          <fieldset key={index} disabled={disabled} className="min-w-0 rounded-2xl border border-[var(--border)] p-3 sm:p-4">
            <legend className="px-1 text-xs font-medium text-[var(--muted)]">{blocks.length > 1 ? `Horario ${index + 1}` : "Días"}</legend>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const pressed = block.days.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    aria-pressed={pressed}
                    aria-label={`${pressed ? "Desactivar" : "Activar"} ${day.name}`}
                    className={`h-10 min-w-12 rounded-full px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${pressed ? "bg-[var(--accent)] text-[var(--accent-fg)]" : "border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"}`}
                    onClick={() => update(index, {
                      ...block,
                      days: pressed ? block.days.filter((value) => value !== day.id) : sortDays([...block.days, day.id]),
                    })}
                  >
                    {day.short}
                  </button>
                );
              })}
            </div>
            <ShiftRange id={id} index={index} label="Primer turno" start={block.start} end={block.end} disabled={disabled || block.days.length === 0} onChange={(start, end) => update(index, { ...block, start, end })} />
            {block.secondStart && block.secondEnd ? (
              <ShiftRange id={id} index={index} shift="second" label="Segundo turno" start={block.secondStart} end={block.secondEnd} disabled={disabled || block.days.length === 0} onChange={(secondStart, secondEnd) => update(index, { ...block, secondStart, secondEnd })} />
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className={btnGhost}
                aria-pressed={Boolean(block.secondStart)}
                disabled={disabled}
                onClick={() => update(index, block.secondStart ? { days: block.days, start: block.start, end: block.end } : { ...block, secondStart: "17:00", secondEnd: "20:00" })}
              >
                {block.secondStart ? "Quitar segundo turno" : "Agregar segundo turno"}
              </button>
              {blocks.length > 1 ? (
                <button type="button" className={btnGhost} onClick={() => { if (block.days.length) setEdited(true); setBlocks((current) => current.filter((_, blockIndex) => blockIndex !== index)); }}>
                  Quitar horario
                </button>
              ) : null}
            </div>
          </fieldset>
        ))}
      </div>
      <button
        type="button"
        className={`${btnGhost} mt-3`}
        disabled={disabled || blocks.length >= 4}
        onClick={() => setBlocks((current) => [...current, { ...EMPTY_BLOCK }])}
      >
        Agregar otro horario
      </button>
      {error || liveError ? <p role="alert" className="mt-2 text-sm text-[var(--destructive)]">{error || liveError}</p> : null}
    </div>
  );
}
