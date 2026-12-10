"use client";
import { useId, useState } from "react";
import { TimePicker } from "@/components/datetime-pickers";
import { btnGhost, btnPrimary, panelClass } from "@/lib/ui/styles";
import type { TramiteConfig } from "@/lib/tramite-types";
const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
type Schedule = NonNullable<TramiteConfig["activitySchedule"]>;
export function ActivitySchedule({ initial, pending }: { initial?: Schedule; pending: boolean }) {
  const [rows, setRows] = useState<Schedule>(initial ?? []);
  const id = useId();
  function patch(index: number, next: Partial<Schedule[number]>) { setRows(previous => previous.map((row, i) => i === index ? {...row,...next} : row)); }
  return <section className={`@container ${panelClass}`}>
    <input type="hidden" name="activitySchedule" value={JSON.stringify(rows)} />
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-semibold uppercase tracking-wide">Días y horarios de la actividad</h2>
      <button type="button" disabled={pending || rows.length >= 14} className={btnPrimary} onClick={() => setRows(previous => [...previous,{days:[],start:"09:00",end:"10:00"}])}>Agregar horario</button>
    </div>
    {!rows.length ? <p className="mt-3 text-sm text-[var(--muted)]">Opcional, para clases o capacitaciones. Las horas corresponden a Argentina.</p> : null}
    {rows.map((row,index) => <div key={index} className="relative mt-5 border-t border-[var(--border)] pt-5">
      <button type="button" disabled={pending} aria-label="Quitar horario" title="Quitar horario" className={`${btnGhost} absolute right-0 top-2 size-10 px-0`} onClick={() => setRows(previous => previous.filter((_,i) => i !== index))}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
      </button>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 @min-[18rem]:grid-cols-2 @min-[48rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] @min-[48rem]:pr-12">
      <fieldset disabled={pending} className="col-span-full min-w-0 pr-12 @min-[48rem]:col-span-1 @min-[48rem]:pr-0"><legend className="text-sm font-medium">Días</legend><div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">{days.map((day,number) => <label key={day} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={row.days.includes(number)} onChange={event => patch(index,{days:event.target.checked ? [...row.days,number].sort() : row.days.filter(value => value !== number)})} />{day}</label>)}</div></fieldset>
      <div className="min-w-0"><label htmlFor={`${id}-${index}-start`} className="text-sm">Hora de inicio</label><TimePicker compact id={`${id}-${index}-start`} disabled={pending} value={row.start} onChange={start => patch(index,{start})} className="mt-1.5" /></div><div className="min-w-0"><label htmlFor={`${id}-${index}-end`} className="text-sm">Hora de fin</label><TimePicker compact id={`${id}-${index}-end`} disabled={pending} value={row.end} onChange={end => patch(index,{end})} className="mt-1.5" /></div></div>
    </div>)}
  </section>;
}
