"use client";

import { useId, useState } from "react";
import { DatePicker, TimePicker } from "@/components/datetime-pickers";
import { inputClass, panelClass } from "@/lib/ui/styles";
import type { TramiteConfig } from "@/lib/tramite-types";
import { instantToDatetimeLocal } from "@/lib/site-pagos";

export function RegistrationConfig({ initial, count, pending }: {
  initial?: TramiteConfig["registration"]; count: number; pending: boolean;
}) {
  const [config, setConfig] = useState(initial ?? { capacity: 20, closed: false });
  const id = useId();
  const remaining = Math.max(0, config.capacity - count);
  return <section className={panelClass}>
    <input type="hidden" name="typeConfig" value={JSON.stringify({ slots: [], documents: [], registration: config })} />
    <h2 className="text-sm font-semibold uppercase tracking-wide">Configuración de inscripción</h2>
    <div className="mt-5 grid min-w-0 gap-5 sm:grid-cols-2">
      <label className="text-sm" htmlFor={`${id}-capacity`}>Cupo total
        <input id={`${id}-capacity`} type="number" inputMode="numeric" min={Math.max(1, count)} max={100000} required
          value={config.capacity || ""} disabled={pending} className={`mt-1.5 ${inputClass}`}
          onChange={event => setConfig(previous => ({ ...previous, capacity: Number(event.target.value) }))} />
      </label>
      <div className="self-end text-sm text-[var(--muted)]" role="status">{count} inscripciones confirmadas · {remaining} lugares disponibles</div>
      <RegistrationWindow label="Apertura" value={config.opensAt} pending={pending} onChange={opensAt => setConfig(previous => ({ ...previous, opensAt }))} />
      <RegistrationWindow label="Cierre" value={config.closesAt} pending={pending} onChange={closesAt => setConfig(previous => ({ ...previous, closesAt }))} />
    </div>
    <label className="mt-5 flex min-h-10 items-center gap-3 text-sm">
      <input type="checkbox" disabled={pending} checked={config.closed} onChange={event => setConfig(previous => ({ ...previous, closed: event.target.checked }))} />
      Cerrar las inscripciones ahora
    </label>
    <p className="mt-3 text-sm text-[var(--muted)]">Cada envío confirma un lugar. Se admite una inscripción por DNI y se cierra al completar el cupo. Las horas corresponden a Argentina.</p>
  </section>;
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
  return <div className="min-w-0 border-t border-[var(--border)] pt-4">
    <label className="flex min-h-10 items-center gap-3 text-sm">
      <input type="checkbox" checked={active} disabled={pending} onChange={event => {
        setActive(event.target.checked);
        if (event.target.checked) update(date, time); else onChange(null);
      }} />
      Programar {label.toLowerCase()}
    </label>
    {active ? <div className="mt-2 grid min-w-0 grid-cols-2 gap-3">
      <div className="min-w-0"><label htmlFor={`${id}-date`} className="text-sm">Fecha de {label.toLowerCase()}</label>
        <DatePicker compact id={`${id}-date`} required disabled={pending} value={date} onChange={next => update(next, time)} className="mt-1.5" />
      </div>
      <div className="min-w-0"><label htmlFor={`${id}-time`} className="text-sm">Hora de {label.toLowerCase()}</label>
        <TimePicker compact id={`${id}-time`} required disabled={pending} value={time} onChange={next => update(date, next)} className="mt-1.5" />
      </div>
    </div> : <p className="text-xs text-[var(--muted)]">{label === "Apertura" ? "Disponible al publicar." : "Sin fecha de cierre; cierra al completar el cupo."}</p>}
  </div>;
}
