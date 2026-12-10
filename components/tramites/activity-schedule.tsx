"use client";

import { useId, useState } from "react";
import { TimePicker } from "@/components/datetime-pickers";
import { IconPlus } from "@/components/ui/icons";
import type { TramiteConfig } from "@/lib/tramite-types";

const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MAX_ROWS = 14;
type Schedule = NonNullable<TramiteConfig["activitySchedule"]>;

export function ActivitySchedule({ initial, pending }: { initial?: Schedule; pending: boolean }) {
  const [rows, setRows] = useState<Schedule>(initial ?? []);
  const id = useId();

  function patch(index: number, next: Partial<Schedule[number]>) {
    setRows((previous) => previous.map((row, i) => (i === index ? { ...row, ...next } : row)));
  }

  return (
    <section className="card overflow-hidden">
      <div className="card-head">
        <h2 className="section-title">Días y horarios</h2>
        <span className="text-xs text-[var(--muted)]">Opcional</span>
      </div>
      <div className="card-body space-y-3">
        <input type="hidden" name="activitySchedule" value={JSON.stringify(rows)} />
        <p className="field-help mt-0">
          Para clases o capacitaciones que se repiten en la semana. Las horas corresponden a Argentina.
        </p>
        {rows.map((row, index) => (
          <fieldset key={index} disabled={pending} className="min-w-0 rounded-md border border-[var(--border)] p-3">
            <legend className="px-1 text-xs text-[var(--muted)]">Horario {index + 1}</legend>
            <p className="field-label">Días</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {days.map((day, number) => (
                <label key={day} className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--accent)]"
                    checked={row.days.includes(number)}
                    onChange={(event) =>
                      patch(index, {
                        days: event.target.checked
                          ? [...row.days, number].sort()
                          : row.days.filter((value) => value !== number),
                      })
                    }
                  />
                  {day}
                </label>
              ))}
            </div>
            <div className="mt-3 grid min-w-0 grid-cols-2 gap-3 sm:max-w-sm">
              <div className="min-w-0">
                <label htmlFor={`${id}-${index}-start`} className="field-label">Hora de inicio</label>
                <TimePicker compact id={`${id}-${index}-start`} disabled={pending} value={row.start} onChange={(start) => patch(index, { start })} />
              </div>
              <div className="min-w-0">
                <label htmlFor={`${id}-${index}-end`} className="field-label">Hora de fin</label>
                <TimePicker compact id={`${id}-${index}-end`} disabled={pending} value={row.end} onChange={(end) => patch(index, { end })} />
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                className="btn btn-danger-quiet btn-sm"
                onClick={() => setRows((previous) => previous.filter((_, i) => i !== index))}
              >
                Quitar horario
              </button>
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pending || rows.length >= MAX_ROWS}
            className="btn btn-secondary"
            onClick={() => setRows((previous) => [...previous, { days: [], start: "09:00", end: "10:00" }])}
          >
            <IconPlus />
            Agregar horario
          </button>
          {rows.length >= MAX_ROWS ? (
            <span className="text-xs text-[var(--muted)]">Llegaste al máximo de {MAX_ROWS} horarios.</span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
