"use client";

import { useEffect, useState } from "react";
import { Select } from "@/components/select";
import { DatePicker, TimePicker } from "@/components/datetime-pickers";
import { instantToDatetimeLocal, nowDatetimeLocal } from "@/lib/site-pagos";
import type { SitePagoDTO } from "@/app/actions/acreditacion";

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const YEAR_KEY = "alministerio-programas-periodo-year";

export function PeriodoFields({ editing, disabled }: { editing: SitePagoDTO | null; disabled: boolean }) {
  const initial = editing ? instantToDatetimeLocal(editing.scheduledAt) : nowDatetimeLocal();
  const explicitYear = editing?.periodo.match(/\b(\d{4})\b/)?.[1];
  const initialYear = explicitYear ?? initial.slice(0, 4);
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(() => MONTHS.find(m => editing?.periodo.toLowerCase().includes(m.toLowerCase())) ?? MONTHS[Number(initial.slice(5, 7)) - 1]);
  const [date, setDate] = useState(initial.slice(0, 10));
  const [time, setTime] = useState(initial.slice(11, 16));

  useEffect(() => {
    if (editing) return;
    try {
      const saved = localStorage.getItem(YEAR_KEY);
      if (saved && /^\d{4}$/.test(saved) && Number(saved) >= 1900 && Number(saved) <= 2200) setYear(saved);
    } catch { /* Storage may be unavailable; use the current year. */ }
  }, [editing]);

  const currentYear = Number(nowDatetimeLocal().slice(0, 4));
  const years = Array.from(new Set([...Array.from({ length: 16 }, (_, i) => String(currentYear - 5 + i)), year])).sort();
  return <>
    <div className="col-span-full min-w-0 @min-[52rem]:col-span-1">
      <p id="pago-periodo-label" className="text-sm font-medium">Período</p>
      <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
        <Select id="pago-mes" aria-label="Mes del período" options={MONTHS.map(label => ({ label, value: label }))} value={month} onChange={setMonth} disabled={disabled} required />
        <Select id="pago-anio" aria-label="Año del período" options={years.map(value => ({ label: value, value }))} value={year} onChange={value => { setYear(value); try { localStorage.setItem(YEAR_KEY, value); } catch { /* Keep selection in memory. */ } }} disabled={disabled} required />
      </div>
      <input type="hidden" name="periodo" value={`${month} ${year}`} />
    </div>
    <div className="min-w-0"><label htmlFor="pago-fecha" className="text-sm font-medium">Fecha</label><DatePicker compact id="pago-fecha" className="mt-1.5" value={date} onChange={setDate} disabled={disabled} required aria-label="Fecha de acreditación" /></div>
    <div className="min-w-0"><label htmlFor="pago-hora" className="text-sm font-medium">Hora</label><TimePicker compact id="pago-hora" className="mt-1.5" value={time} onChange={setTime} disabled={disabled} required aria-label="Hora de acreditación" /></div>
    <input type="hidden" name="scheduledAt" value={date && time ? `${date}T${time}` : ""} />
  </>;
}
