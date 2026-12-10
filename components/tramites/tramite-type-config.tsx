"use client";

import { useId, useRef, useState } from "react";
import { btnPrimary, btnGhost, inputClass, panelClass } from "@/lib/ui/styles";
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
    <section className={`@container ${panelClass}`}>
      <input type="hidden" name="typeConfig" value={JSON.stringify(config)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--foreground)]">{documents ? "Documentos" : "Fecha"}</h2>
        <button type="button" className={btnPrimary} disabled={pending} onClick={add}>
          {documents ? "Agregar documento" : "Agregar fecha"}
        </button>
      </div>
      {documents ? <>
        <input ref={uploadRef} type="file" accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" multiple className="sr-only" tabIndex={-1} aria-label="Seleccionar documentos" disabled={pending}
          onChange={event => { if (event.target.files) selectFiles(event.target.files); event.target.value = ""; }} />
        <button type="button" disabled={pending} onClick={() => uploadRef.current?.click()}
          onDragOver={event => { event.preventDefault(); if (!pending) setDragging(true); }} onDragLeave={() => setDragging(false)}
          onDrop={event => { event.preventDefault(); setDragging(false); if (!pending) selectFiles(event.dataTransfer.files); }}
          className={`mt-5 flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-5 text-center transition-colors ${dragging ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-[var(--border)] bg-[var(--muted-bg)]/20"}`}>
          <span className="font-medium">Arrastrá archivos o hacé clic para cargarlos</span>
          <span className="text-sm text-[var(--muted)]">PDF, JPG/JPEG o PNG · hasta 8 MB por archivo</span>
        </button>
        {uploadError ? <p role="alert" className="mt-3 text-sm text-[var(--destructive)]">{uploadError}</p> : null}
        {config.documents.map((document, i) => <div key={document.id ?? document.url} className="relative mt-5 border-t border-[var(--border)] pt-5">
          <button type="button" className={`${btnGhost} absolute right-2 top-2 size-10 shrink-0 px-0`} disabled={pending} aria-label="Quitar documento" title="Quitar documento"
            onClick={() => { setConfig(c => ({ ...c, documents: c.documents.filter((_, j) => j !== i) })); if (document.id) setFiles(previous => { const next = {...previous}; delete next[document.id!]; return next; }); }}><RemoveIcon /></button>
          <div className="grid min-w-0 gap-3 pr-12 md:grid-cols-2">
            <label className="min-w-0 text-sm">Nombre
              <input required maxLength={160} value={document.title} disabled={pending} className={`mt-1 ${inputClass}`} onChange={event => patchDocument(i, { title: event.target.value })} />
            </label>
            <p className="self-end break-words text-sm text-[var(--muted)]">{document.fileName ?? "Archivo guardado"}</p>
          </div>
          {document.id && files[document.id] ? <input name={`document-${document.id}`} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" ref={element => {
            if (!element) return; const transfer = new DataTransfer(); transfer.items.add(files[document.id!]); element.files = transfer.files;
          }} /> : null}
        </div>)}
      </> : (
        <>
          {config.slots.map((slot, i) => (
            <BookingSlotEditor key={slot.id} slot={slot} reserved={counts[slot.id] ?? 0} pending={pending}
              onChange={patch => patchSlot(i, patch)}
              onRemove={() => setConfig(c => ({ ...c, slots: c.slots.filter((_, j) => j !== i) }))} />
          ))}
        </>
      )}
    </section>
  );
}


type Slot = TramiteConfig["slots"][number];
function BookingSlotEditor({ slot, reserved, pending, onChange, onRemove }: {
  slot: Slot; reserved: number; pending: boolean;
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
    <div className="relative mt-5 border-t border-[var(--border)] pt-5">
      <button type="button" className={`${btnGhost} absolute right-2 top-2 size-10 shrink-0 px-0`} disabled={pending || reserved > 0} onClick={onRemove} aria-label="Quitar fecha" title="Quitar fecha">
        <RemoveIcon />
      </button>
      <div className="grid min-w-0 grid-cols-1 items-end gap-4 pt-8 @min-[28rem]:grid-cols-2 @min-[48rem]:grid-cols-[minmax(0,1fr)_minmax(0,.8fr)_minmax(0,1.2fr)_7rem] @min-[48rem]:pt-0 @min-[48rem]:pr-12">
      <div className="min-w-0"><label htmlFor={`${id}-date`} className="text-sm">Fecha</label>
        <DatePicker compact placeholder="Fecha" id={`${id}-date`} aria-label="Fecha de reserva" required disabled={pending || reserved > 0}
          value={date} onChange={value => changeDateTime(value, time)} className="mt-1" />
      </div>
      <div className="min-w-0"><label htmlFor={`${id}-time`} className="text-sm">Hora</label>
        <TimePicker compact placeholder="Hora" id={`${id}-time`} aria-label="Hora de reserva" required disabled={pending || reserved > 0}
          value={time} onChange={value => changeDateTime(date, value)} className="mt-1" />
      </div>
      <label className="min-w-0 text-sm">Lugar
        <input required maxLength={200} disabled={pending || reserved > 0} value={slot.location}
          className={`mt-1 ${inputClass}`} onChange={event => onChange({ location: event.target.value })} />
      </label>
      <label className="min-w-0 text-sm">Cupo total
        <input required type="text" inputMode="numeric" pattern="[1-9][0-9]*" maxLength={6} disabled={pending}
          value={capacity} aria-describedby={reserved ? `${id}-reserved` : undefined}
          className={`mt-1 ${inputClass}`} onChange={event => {
            const value = event.target.value.replace(/\D/g, "").replace(/^0+/, "");
            setCapacity(value); onChange({ capacity: Number(value) });
          }} />
      </label>
      {reserved ? <p id={`${id}-reserved`} className="text-xs text-[var(--muted)] col-span-full">{reserved} reservas confirmadas. Conservá fecha y lugar; el cupo mínimo es {reserved}.</p> : null}
      </div>
    </div>
  );
}

function RemoveIcon() { return <svg className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>; }
