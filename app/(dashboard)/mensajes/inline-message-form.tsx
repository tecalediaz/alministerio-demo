"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition, type ClipboardEvent, type DragEvent, type FormEvent } from "react";
import { createMessageAction, extractMessageScreenshotAction } from "@/app/actions/messages";
import { PendingLabel } from "@/components/button-spinner";
import { type MessagePlatform } from "@/lib/messages/workflow";
import { btnPrimary, btnSecondary, inputClass, labelClass, textareaClass } from "@/lib/ui/styles";

import { MessageErrorDialog } from "./message-error-dialog";

export type MessageAccount = { id: string; name: string; platforms: MessagePlatform[] };
export const platformLabels: Record<MessagePlatform, string> = { INSTAGRAM: "Instagram", FACEBOOK: "Facebook", X: "X", TIKTOK: "TikTok" };

export function InlineMessageForm({ account, onCreated, onCancel }: {
  account: MessageAccount; onCreated: (id: string) => void; onCancel: () => void;
}) {
  const [platform, setPlatform] = useState<MessagePlatform | "">(account.platforms.length === 1 ? account.platforms[0] : "");
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!screenshot) { setPreview(null); return; }
    const url = URL.createObjectURL(screenshot);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshot]);

  function chooseScreenshot(file: File | null) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 4 * 1024 * 1024) {
      setError("Usá una imagen JPG, PNG o WebP de hasta 4 MB.");
      return;
    }
    setScreenshot(file);
    setNotice("");
  }

  function onPaste(event: ClipboardEvent<HTMLFormElement>) {
    const image = Array.from(event.clipboardData.files).find((file) => file.type.startsWith("image/"));
    if (image) { event.preventDefault(); chooseScreenshot(image); }
  }

  function onDragOver(event: DragEvent<HTMLFormElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDragging(true);
  }

  function onDrop(event: DragEvent<HTMLFormElement>) {
    event.preventDefault(); setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    chooseScreenshot(files.find((file) => file.type.startsWith("image/")) ?? files[0] ?? null);
  }

  function chooseFile() {
    if (!fileInputRef.current) return;
    fileInputRef.current.value = "";
    fileInputRef.current.click();
  }

  function readScreenshot() {
    if (!screenshot) return;
    startReading(async () => {
      try {
      const form = new FormData(); form.set("screenshot", screenshot);
      form.set("accountId", account.id);
      const result = await extractMessageScreenshotAction(form);
      if ("error" in result) { setError(result.error); return; }
      if (result.message) setMessage(result.message);
      if (result.username) setUsername(result.username);
      if (result.platform && account.platforms.includes(result.platform as MessagePlatform)) setPlatform(result.platform as MessagePlatform);
      setNotice("Revisá los datos extraídos antes de guardar.");
      } catch {
        setError("No pudimos leer la captura. Intentá nuevamente.");
      }
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData();
    form.set("accountId", account.id);
    form.set("platform", platform);
    form.set("socialUsername", username);
    form.set("originalMessage", message);
    if (screenshot) form.set("screenshot", screenshot);
    startSaving(async () => {
      try {
      const result = await createMessageAction(form);
      if ("error" in result) { setError(result.error); return; }
      setUsername(""); setMessage(""); setScreenshot(null); setNotice("");
      onCreated(result.id);
      } catch {
        setError("No pudimos guardar el mensaje. Tus datos siguen en el formulario; intentá nuevamente.");
      }
    });
  }

  return <form onSubmit={submit} onPaste={onPaste} onDragOver={onDragOver} onDragLeave={() => setDragging(false)} onDrop={onDrop}
    className={`grid gap-4 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 ${dragging ? "ring-2 ring-[var(--accent)]" : ""}`}>
    <div className="grid gap-4 sm:grid-cols-2">
      <fieldset className="min-w-0"><legend className="text-xs font-medium">Red social</legend>
        {account.platforms.length ? <div className="mt-2 flex flex-wrap gap-2">{account.platforms.map((value) => <button key={value} type="button" aria-pressed={platform === value}
          onClick={() => setPlatform(value)} className={`${platform === value ? btnPrimary : btnSecondary} border border-[var(--border)]`}>{platformLabels[value]}</button>)}</div>
          : <p className="mt-2 text-sm text-[var(--muted)]">Configurá una red en Cuentas para cargar mensajes.</p>}
      </fieldset>
      <label className={labelClass}>Usuario o nombre visible<input className={`${inputClass} mt-1`} value={username} onChange={(event) => setUsername(event.target.value)} maxLength={200} placeholder="@usuario o nombre" required /></label>
    </div>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <label className={`${labelClass} flex min-w-0 flex-col`}>Mensaje<textarea className={`${textareaClass} mt-1 min-h-28 flex-1`} value={message} onChange={(event) => setMessage(event.target.value)} maxLength={10000} placeholder="Pegá la consulta tal como llegó…" required /></label>
    <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => chooseScreenshot(event.target.files?.[0] ?? null)} />
    <div className="min-w-0">
    <p className={`${labelClass} mb-1 hidden lg:block`}>Captura</p>
    {screenshot ? <div className="space-y-3">
      {preview && <div className="overflow-hidden rounded-2xl border border-[var(--border)]"><Image src={preview} alt="Vista previa de la captura" width={900} height={1200} unoptimized className="max-h-64 w-full object-contain" /></div>}
      <div className="flex flex-wrap gap-2"><button type="button" className={btnSecondary} onClick={readScreenshot} disabled={reading}><PendingLabel pending={reading} idle="Leer con IA" busyLabel="Leyendo…" variant="muted" /></button>
        <button type="button" className={btnSecondary} onClick={chooseFile}>Cambiar imagen</button><button type="button" className={btnSecondary} onClick={() => setScreenshot(null)}>Quitar</button></div>
    </div> : <>
      <button type="button" className={`${btnSecondary} lg:hidden`} onClick={chooseFile}>Agregar captura</button>
      <button type="button" onClick={chooseFile}
        className={`hidden min-h-28 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-center text-sm transition-colors lg:flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${dragging ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--accent)]/5"}`}>
        <svg className="size-6 text-[var(--muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8" cy="8" r="1.5" /><path d="m21 15-5-5L5 21" /></svg>
        <span className="font-medium">Arrastrá una captura o hacé clic para agregar</span>
        <span className="text-xs text-[var(--muted)]">JPG, PNG o WebP · Hasta 4 MB</span>
      </button>
    </>}
    </div>
    </div>
    {error && <MessageErrorDialog error={error} onClose={() => setError("")} />}
    {reading && <p role="status" className="text-sm text-[var(--muted)]">La IA está analizando los últimos mensajes. Puede tardar hasta dos minutos.</p>}
    {notice && <p role="status" className="text-sm text-[var(--muted)]">{notice}</p>}
    <div className="flex flex-wrap justify-end gap-2"><button type="button" className={btnSecondary} onClick={onCancel}>Cancelar</button>
      <button type="submit" className={btnPrimary} disabled={saving || reading || !platform || !username.trim() || !message.trim()}><PendingLabel pending={saving} idle="Guardar mensaje" busyLabel="Guardando…" /></button></div>
  </form>;
}
