"use client";
import { Select } from "@/components/select";
import { DatePicker } from "@/components/datetime-pickers";
import { btnPrimary, labelClass, cardClass } from "@/lib/ui/styles";
import type { SubmissionSearch } from "@/lib/submission-tools";

export function AreaInboxFilters({ tramites, values }: { tramites: { id: string; title: string }[]; values: SubmissionSearch }) {
  return <form method="get" className={`${cardClass} grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4`}>
    <div><label className={labelClass} htmlFor="inbox-tramite">Trámite</label><Select id="inbox-tramite" name="tramite" defaultValue={values.tramite ?? ""} options={[{ value: "", label: "Todos los trámites" }, ...tramites.map((t) => ({ value: t.id, label: t.title }))]} /></div>
    <div><label className={labelClass} htmlFor="inbox-desde">Desde</label><DatePicker id="inbox-desde" name="desde" defaultValue={values.desde} /></div>
    <div><label className={labelClass} htmlFor="inbox-hasta">Hasta</label><DatePicker id="inbox-hasta" name="hasta" defaultValue={values.hasta} /></div>
    <div className="flex items-end justify-end"><button className={btnPrimary}>Filtrar</button></div>
  </form>;
}
