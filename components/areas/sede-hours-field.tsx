"use client";

import { useState } from "react";
import { TimePicker } from "@/components/datetime-pickers";
import { IconPlus } from "@/components/ui/icons";
import {
  formatSedeHours,
  parseSedeHours,
  sedeHoursError,
  type SedeHoursBlock,
} from "@/lib/sede-hours";

const DAYS = [
  { id: 1, initial: "L", short: "Lun", name: "Lunes" },
  { id: 2, initial: "M", short: "Mar", name: "Martes" },
  { id: 3, initial: "M", short: "Mié", name: "Miércoles" },
  { id: 4, initial: "J", short: "Jue", name: "Jueves" },
  { id: 5, initial: "V", short: "Vie", name: "Viernes" },
  { id: 6, initial: "S", short: "Sáb", name: "Sábado" },
  { id: 0, initial: "D", short: "Dom", name: "Domingo" },
] as const;

const EMPTY_BLOCK: SedeHoursBlock = { days: [], start: "08:00", end: "16:00" };
const MAX_BLOCKS = 4;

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
    <div className="min-w-0">
      <p className="text-[13px] font-medium text-[var(--foreground)]">{label}</p>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <div className="min-w-0">
          <label htmlFor={startId} className="field-label font-normal text-[var(--muted)]">Desde</label>
          <TimePicker compact id={startId} disabled={disabled} value={start} onChange={(next) => onChange(next, end)} />
        </div>
        <div className="min-w-0">
          <label htmlFor={endId} className="field-label font-normal text-[var(--muted)]">Hasta</label>
          <TimePicker compact id={endId} disabled={disabled} value={end} onChange={(next) => onChange(start, next)} />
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
      <p id={id} className="field-label">Días y horarios de atención</p>
      <p className="text-xs text-[var(--muted)]">
        Marcá los días en los que atiende el área. Las horas son de Argentina.
      </p>
      {parsed.legacy && !edited ? (
        <p className="banner banner-info mt-2">
          Horario cargado antes: “{parsed.legacy}”. Al marcar un día, se reemplaza.
        </p>
      ) : null}
      <div className="mt-2 space-y-2">
        {blocks.map((block, index) => {
          const noDays = block.days.length === 0;
          return (
            <fieldset key={index} disabled={disabled} className="min-w-0 rounded-md border border-[var(--border)] p-3">
              <legend className="px-1 text-xs font-medium text-[var(--muted)]">
                {blocks.length > 1 ? `Horario ${index + 1}` : "Horario"}
              </legend>
              <div role="group" aria-label="Días" className="grid grid-cols-7 gap-1 sm:max-w-md">
                {DAYS.map((day) => {
                  const pressed = block.days.includes(day.id);
                  return (
                    <button
                      key={day.id}
                      type="button"
                      aria-pressed={pressed}
                      aria-label={day.name}
                      title={day.name}
                      className={`flex h-[var(--control-h)] min-w-0 items-center justify-center rounded-md border text-[13px] font-medium transition-colors disabled:opacity-60 ${
                        pressed
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted-bg)]"
                      }`}
                      onClick={() =>
                        update(index, {
                          ...block,
                          days: pressed ? block.days.filter((value) => value !== day.id) : sortDays([...block.days, day.id]),
                        })
                      }
                    >
                      <span aria-hidden className="sm:hidden">{day.initial}</span>
                      <span aria-hidden className="max-sm:hidden">{day.short}</span>
                    </button>
                  );
                })}
              </div>
              {noDays ? (
                <p className="field-help">Marcá al menos un día para cargar las horas.</p>
              ) : null}
              <div className="mt-3 grid gap-3 sm:max-w-md">
                <ShiftRange
                  id={id}
                  index={index}
                  label="Primer turno"
                  start={block.start}
                  end={block.end}
                  disabled={disabled || noDays}
                  onChange={(start, end) => update(index, { ...block, start, end })}
                />
                {block.secondStart && block.secondEnd ? (
                  <ShiftRange
                    id={id}
                    index={index}
                    shift="second"
                    label="Segundo turno"
                    start={block.secondStart}
                    end={block.secondEnd}
                    disabled={disabled || noDays}
                    onChange={(secondStart, secondEnd) => update(index, { ...block, secondStart, secondEnd })}
                  />
                ) : null}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={disabled}
                  onClick={() =>
                    update(
                      index,
                      block.secondStart
                        ? { days: block.days, start: block.start, end: block.end }
                        : { ...block, secondStart: "17:00", secondEnd: "20:00" },
                    )
                  }
                >
                  {block.secondStart ? "Quitar segundo turno" : "Agregar segundo turno"}
                </button>
                {blocks.length > 1 ? (
                  <button
                    type="button"
                    className="btn btn-danger-quiet btn-sm"
                    onClick={() => {
                      if (block.days.length) setEdited(true);
                      setBlocks((current) => current.filter((_, blockIndex) => blockIndex !== index));
                    }}
                  >
                    Quitar horario
                  </button>
                ) : null}
              </div>
            </fieldset>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={disabled || blocks.length >= MAX_BLOCKS}
          onClick={() => setBlocks((current) => [...current, { ...EMPTY_BLOCK }])}
        >
          <IconPlus size={14} />
          Agregar otro horario
        </button>
        <p className="text-xs text-[var(--muted)]">
          {blocks.length >= MAX_BLOCKS
            ? `Llegaste al máximo de ${MAX_BLOCKS} horarios.`
            : "Usalo si algunos días tienen otro horario."}
        </p>
      </div>
      {error || liveError ? <p role="alert" className="field-error">{error || liveError}</p> : null}
    </div>
  );
}
