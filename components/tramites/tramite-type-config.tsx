"use client";

import { useId, useRef, useState } from "react";
import { IconPlus, IconUpload } from "@/components/ui/icons";
import { DatePicker, TimePicker } from "@/components/datetime-pickers";
import type { ManagedTramiteKind, TramiteConfig } from "@/lib/tramite-types";

type Props = {
  kind: ManagedTramiteKind;
  initial?: TramiteConfig;
  pending: boolean;
  counts?: Record<string, number>;
};

/** The hidden configuration remains present when reserved date/location controls are disabled. */
export function TramiteTypeConfig({ kind, initial, pending, counts = {} }: Props) {
  const [config, setConfig] = useState<TramiteConfig>(initial ?? { slots: [], documents: [] });
  const uploadRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<Record<string, File>>({});
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);
  const documents = kind === "documentos";

  function patchSlot(index: number, patch: Partial<TramiteConfig["slots"][number]>) {
    setConfig(c => ({ ...c, slots: c.slots.map((slot, i) => i === index ? { ...slot, ...patch } : slot) }));
  }

  function patchDocument(index: number, patch: Partial<TramiteConfig["documents"][number]>) {
    setConfig(c => ({ ...c, documents: c.documents.map((document, i) => i === index ? { ...document, ...patch } : document) }));
  }

  function add() {
    if (documents) { uploadRef.current?.click(); return; }
    setConfig(c => ({ ...c, slots: [...c.slots, { id: crypto.randomUUID(), date: "", location: "", capacity: 1 }] }));
  }
  function selectFiles(incoming: FileList | File[]) {
    const selected = Array.from(incoming);
    if (config.documents.length + selected.length > 30) { setUploadError("Podés cargar hasta 30 archivos."); return; }
    if (selected.some(file => !["application/pdf", "image/jpeg", "image/png"].includes(file.type) || !/\.(pdf|jpe?g|png)$/i.test(file.name) || file.size > 8 * 1024 * 1024)) {
      setUploadError("Solo PDF, JPG/JPEG y PNG, hasta 8 MB por archivo."); return;
    }
    const added = selected.map(file => ({ id: crypto.randomUUID(), file }));
    setFiles(previous => ({ ...previous, ...Object.fromEntries(added.map(item => [item.id, item.file])) }));
    setConfig(c => ({ ...c, documents: [...c.documents, ...added.map(item => ({ id: item.id, title: item.file.name.replace(/\.[^.]+$/, "").slice(0,160), url: "", fileName: item.file.name.slice(0,180) }))] }));
    setUploadError("");
  }

  return (
    <section className="card overflow-hidden">
      <div className="card-head">
        <h2 className="section-title">{documents ? "Documentos" : "Fechas y cupos"}</h2>
        <span className="text-xs text-[var(--muted)]">
          {documents
            ? `${config.documents.length} de 30`
            : config.slots.length === 1 ? "1 fecha" : `${config.slots.length} fechas`}
        </span>
      </div>
      <div className="card-body space-y-3">
        <input type="hidden" name="typeConfig" value={JSON.stringify(config)} />
        {documents ? <>
          <input ref={uploadRef} type="file" accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" multiple className="sr-only" tabIndex={-1} aria-label="Seleccionar documentos" disabled={pending}
            onChange={event => { if (event.target.files) selectFiles(event.target.files); event.target.value = ""; }} />
          <button type="button" disabled={pending} onClick={add}
            onDragOver={event => { event.preventDefault(); if (!pending) setDragging(true); }} onDragLeave={() => setDragging(false)}
            onDrop={event => { event.preventDefault(); setDragging(false); if (!pending) selectFiles(event.dataTransfer.files); }}
            className={`flex w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed px-3 py-5 text-center transition-colors disabled:opacity-60 ${dragging ? "border-[var(--accent)] bg-[var(--accent-bg)]" : "border-[var(--border)] bg-[var(--muted-bg)]/40 hover:bg-[var(--muted-bg)]"}`}>
            <IconUpload className="text-[var(--muted)]" />
            <span className="text-sm font-medium">Arrastrá archivos o hacé clic para cargarlos</span>
            <span className="text-xs text-[var(--muted)]">PDF, JPG/JPEG o PNG · hasta 8 MB por archivo · hasta 64 MB por guardado · máximo 30 archivos</span>
          </button>
          {uploadError ? <p role="alert" className="field-error">{uploadError}</p> : null}
          {config.documents.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)]">Todavía no hay documentos. Cargá al menos uno para poder guardar.</p>
          ) : null}
          {config.documents.map((document, i) => <div key={document.id ?? document.url} className="flex min-w-0 flex-wrap items-end gap-x-3 gap-y-2 rounded-md border border-[var(--border)] p-3">
            <label className="min-w-0 flex-1 basis-56">
              <span className="field-label">Nombre</span>
              <input required maxLength={160} value={document.title} disabled={pending} className="input" onChange={event => patchDocument(i, { title: event.target.value })} />
              <span className="field-help block break-all">{document.fileName ?? "Archivo guardado"}</span>
            </label>
            <button type="button" className="btn btn-danger-quiet btn-sm ml-auto self-center" disabled={pending}
              onClick={() => { setConfig(c => ({ ...c, documents: c.documents.filter((_, j) => j !== i) })); if (document.id) setFiles(previous => { const next = {...previous}; delete next[document.id!]; return next; }); }}>Quitar documento</button>
            {document.id && files[document.id] ? <input name={`document-${document.id}`} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" ref={element => {
              if (!element) return; const transfer = new DataTransfer(); transfer.items.add(files[document.id!]); element.files = transfer.files;
            }} /> : null}
          </div>)}
        </> : (
          <>
            <p className="field-help mt-0">Cada fecha tiene lugar y cupo propios. Las horas corresponden a Argentina.</p>
            {config.slots.length === 0 ? (
              <p className="text-[13px] text-[var(--muted)]">Todavía no hay fechas. Agregá al menos una para poder guardar.</p>
            ) : null}
            {config.slots.map((slot, i) => (
              <BookingSlotEditor key={slot.id} index={i} slot={slot} reserved={counts[slot.id] ?? 0} pending={pending}
                onChange={patch => patchSlot(i, patch)}
                onRemove={() => setConfig(c => ({ ...c, slots: c.slots.filter((_, j) => j !== i) }))} />
            ))}
            <button type="button" className="btn btn-secondary" disabled={pending} onClick={add}>
              <IconPlus />
              Agregar fecha
            </button>
          </>
        )}
      </div>
    </section>
  );
}


type Slot = TramiteConfig["slots"][number];
function BookingSlotEditor({ index, slot, reserved, pending, onChange, onRemove }: {
  index: number; slot: Slot; reserved: number; pending: boolean;
  onChange: (patch: Partial<Slot>) => void; onRemove: () => void;
}) {
  const id = useId();
  const initial = slot.date ? new Date(new Date(slot.date).getTime() - 3 * 3600000).toISOString().slice(0, 16) : "";
  const [date, setDate] = useState(initial.slice(0, 10));
  const [time, setTime] = useState(initial.slice(11, 16));
  const [capacity, setCapacity] = useState(String(slot.capacity));
  function changeDateTime(nextDate: string, nextTime: string) {
    setDate(nextDate); setTime(nextTime);
    onChange({ date: nextDate && nextTime ? new Date(`${nextDate}T${nextTime}:00-03:00`).toISOString() : "" });
  }
  return (
    <fieldset className="min-w-0 rounded-md border border-[var(--border)] p-3">
      <legend className="px-1 text-xs text-[var(--muted)]">Fecha {index + 1}</legend>
      <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]">
        <div className="min-w-0"><label htmlFor={`${id}-date`} className="field-label">Fecha</label>
          <DatePicker compact placeholder="Fecha" id={`${id}-date`} aria-label="Fecha de reserva" required disabled={pending || reserved > 0}
            value={date} onChange={value => changeDateTime(value, time)} />
        </div>
        <div className="min-w-0"><label htmlFor={`${id}-time`} className="field-label">Hora</label>
          <TimePicker compact placeholder="Hora" id={`${id}-time`} aria-label="Hora de reserva" required disabled={pending || reserved > 0}
            value={time} onChange={value => changeDateTime(date, value)} />
        </div>
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <label htmlFor={`${id}-capacity`} className="field-label">Cupo total</label>
          <input id={`${id}-capacity`} required type="text" inputMode="numeric" pattern="[1-9][0-9]*" maxLength={6} disabled={pending}
            value={capacity} aria-describedby={reserved ? `${id}-reserved` : undefined}
            className="input" onChange={event => {
              const value = event.target.value.replace(/\D/g, "").replace(/^0+/, "");
              setCapacity(value); onChange({ capacity: Number(value) });
            }} />
        </div>
        <div className="col-span-full min-w-0">
          <label htmlFor={`${id}-location`} className="field-label">Lugar</label>
          <input id={`${id}-location`} required maxLength={200} disabled={pending || reserved > 0} value={slot.location}
            className="input" onChange={event => onChange({ location: event.target.value })} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-reserved`} className="min-w-0 flex-1 basis-48 text-xs text-[var(--muted)]">
          {reserved
            ? `${reserved} reservas confirmadas. Fecha, hora y lugar quedan fijos y no se puede quitar; el cupo mínimo es ${reserved}.`
            : "Sin reservas todavía."}
        </p>
        <button type="button" className="btn btn-danger-quiet btn-sm" disabled={pending || reserved > 0} onClick={onRemove}>
          Quitar fecha
        </button>
      </div>
    </fieldset>
  );
}
