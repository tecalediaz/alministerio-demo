"use client";

import { useId, useState } from "react";
import { DatePicker, TimePicker } from "@/components/datetime-pickers";
import type { TramiteConfig } from "@/lib/tramite-types";
import { instantToDatetimeLocal } from "@/lib/site-pagos";

export function RegistrationConfig({ initial, count, pending }: {
  initial?: TramiteConfig["registration"]; count: number; pending: boolean;
}) {
  const [config, setConfig] = useState(initial ?? { capacity: 20, closed: false });
  const id = useId();
  const remaining = Math.max(0, config.capacity - count);
  return (
    <section className="card overflow-hidden">
      <div className="card-head">
        <h2 className="section-title">Inscripción</h2>
      </div>
      <div className="card-body space-y-3">
        <input type="hidden" name="typeConfig" value={JSON.stringify({ slots: [], documents: [], registration: config })} />
        <div className="max-w-xs">
          <label className="field-label" htmlFor={`${id}-capacity`}>Cupo total</label>
          <input
            id={`${id}-capacity`}
            type="number"
            inputMode="numeric"
            min={Math.max(1, count)}
            max={100000}
            required
            value={config.capacity || ""}
            disabled={pending}
            className="input"
            aria-describedby={`${id}-capacity-help`}
            onChange={(event) => setConfig((previous) => ({ ...previous, capacity: Number(event.target.value) }))}
          />
          <p id={`${id}-capacity-help`} className="field-help" role="status">
            {count} inscripciones confirmadas · {remaining} lugares disponibles
          </p>
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <RegistrationWindow label="Apertura" value={config.opensAt} pending={pending} onChange={(opensAt) => setConfig((previous) => ({ ...previous, opensAt }))} />
          <RegistrationWindow label="Cierre" value={config.closesAt} pending={pending} onChange={(closesAt) => setConfig((previous) => ({ ...previous, closesAt }))} />
        </div>
        <label className="flex items-center gap-2 border-t border-[var(--border-soft)] pt-3 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-[var(--accent)]"
            disabled={pending}
            checked={config.closed}
            onChange={(event) => setConfig((previous) => ({ ...previous, closed: event.target.checked }))}
          />
          Cerrar las inscripciones ahora
        </label>
        <p className="field-help mt-0">
          Cada envío confirma un lugar. Se admite una inscripción por DNI y se cierra al completar el cupo. Las horas corresponden a Argentina.
        </p>
      </div>
    </section>
  );
}

function RegistrationWindow({ label, value, pending, onChange }: {
  label: string; value?: string | null; pending: boolean; onChange: (value: string | null) => void;
}) {
  const id = useId();
  const local = value ? instantToDatetimeLocal(value) : "";
  const [active, setActive] = useState(Boolean(value));
  const [date, setDate] = useState(local.slice(0, 10));
  const [time, setTime] = useState(local.slice(11, 16) || "09:00");
  function update(nextDate: string, nextTime: string) {
    setDate(nextDate); setTime(nextTime);
    onChange(nextDate && nextTime ? new Date(`${nextDate}T${nextTime}:00-03:00`).toISOString() : "");
  }
  return (
    <div className="min-w-0 rounded-md border border-[var(--border)] p-3">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          className="size-4 accent-[var(--accent)]"
          checked={active}
          disabled={pending}
          onChange={(event) => {
            setActive(event.target.checked);
            if (event.target.checked) update(date, time); else onChange(null);
          }}
        />
        Programar {label.toLowerCase()}
      </label>
      {active ? (
        <div className="mt-2 grid min-w-0 grid-cols-2 gap-2">
          <div className="min-w-0">
            <label htmlFor={`${id}-date`} className="field-label">Fecha de {label.toLowerCase()}</label>
            <DatePicker compact id={`${id}-date`} required disabled={pending} value={date} onChange={(next) => update(next, time)} />
          </div>
          <div className="min-w-0">
            <label htmlFor={`${id}-time`} className="field-label">Hora de {label.toLowerCase()}</label>
            <TimePicker compact id={`${id}-time`} required disabled={pending} value={time} onChange={(next) => update(date, next)} />
          </div>
          {!date || !time ? (
            <p className="field-error col-span-2 mt-0">Elegí la fecha y la hora, o desactivá esta opción.</p>
          ) : null}
        </div>
      ) : (
        <p className="field-help">{label === "Apertura" ? "Disponible al publicar." : "Sin fecha de cierre; cierra al completar el cupo."}</p>
      )}
    </div>
  );
}
