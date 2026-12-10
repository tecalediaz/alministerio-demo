"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, useTransition, type ClipboardEvent, type DragEvent, type FormEvent } from "react";
import { createMessageAction, extractMessageScreenshotAction } from "@/app/actions/messages";
import { PendingLabel } from "@/components/button-spinner";
import { Dialog } from "@/components/ui/dialog";
import { useUnsavedGuard } from "@/components/use-unsaved-guard";
import { IconImage, IconSparkle } from "@/components/ui/icons";
import { type MessagePlatform } from "@/lib/messages/workflow";

export type MessageAccount = { id: string; slug: string; name: string; platforms: MessagePlatform[] };
export const platformLabels: Record<MessagePlatform, string> = { INSTAGRAM: "Instagram", FACEBOOK: "Facebook", X: "X", TIKTOK: "TikTok" };

/** Red social del caso: una opción por red configurada en la cuenta. */
export function PlatformPicker({ platforms, value, onChange }: { platforms: MessagePlatform[]; value: string; onChange: (value: MessagePlatform) => void }) {
  return <fieldset className="min-w-0">
    <legend className="field-label">Red social</legend>
    {platforms.length ? <div className="flex flex-wrap gap-1.5">{platforms.map((platform) => {
      const active = value === platform;
      return <button key={platform} type="button" aria-pressed={active} onClick={() => onChange(platform)}
        className={`btn btn-secondary ${active ? "border-[var(--accent)] bg-[var(--accent-bg)] text-[var(--accent-text)]" : ""}`}>{platformLabels[platform]}</button>;
    })}</div> : <p className="text-[13px] text-[var(--muted)]">Configurá una red en Cuentas para cargar mensajes.</p>}
  </fieldset>;
}

/** Panel "Agregar mensaje" de un área. Se monta al abrir, así cada alta empieza en blanco. */
export function InlineMessageForm({ account, onCreated, onCancel }: {
  account: MessageAccount; onCreated: (id: string) => void; onCancel: () => void;
}) {
  const formId = useId();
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
    setError("");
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
    setError("");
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
    setError("");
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

  const busy = saving || reading;
  // Lo escrito, la captura y lo que leyó la IA no se pierden al cerrar sin querer.
  const { guard, dialog } = useUnsavedGuard(!saving && Boolean(username.trim() || message.trim() || screenshot));
  const cancel = () => guard(onCancel);
  const missing = !account.platforms.length ? "" : !platform ? "Elegí la red social para guardar." : "";

  return <Dialog
    open
    variant="panel"
    onClose={cancel}
    busy={busy}
    title="Agregar mensaje"
    description={account.name}
    initialFocus="input[name=socialUsername]"
    footer={<>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={cancel}>Cancelar</button>
      <button type="submit" form={formId} className="btn btn-primary" disabled={busy || !platform || !username.trim() || !message.trim()}><PendingLabel pending={saving} idle="Guardar mensaje" busyLabel="Guardando…" /></button>
    </>}
  >
    <form id={formId} onSubmit={submit} onPaste={onPaste} onDragOver={onDragOver} onDragLeave={() => setDragging(false)} onDrop={onDrop} className="grid gap-4">
      {error && <p role="alert" className="banner banner-danger">{error}</p>}
      <div>
        <PlatformPicker platforms={account.platforms} value={platform} onChange={setPlatform} />
        {missing && <p className="field-help">{missing}</p>}
      </div>
      <div>
        <label htmlFor={`${formId}-user`} className="field-label">Usuario o nombre visible</label>
        <input id={`${formId}-user`} name="socialUsername" className="input" value={username} onChange={(event) => setUsername(event.target.value)} maxLength={200} placeholder="@usuario o nombre" required />
      </div>
      <div>
        <label htmlFor={`${formId}-message`} className="field-label">Mensaje</label>
        <textarea id={`${formId}-message`} name="originalMessage" className="textarea min-h-32" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={10000} placeholder="Pegá la consulta tal como llegó…" required />
      </div>
      <div className="min-w-0">
        <p className="field-label">Captura <span className="font-normal text-[var(--muted)]">(opcional)</span></p>
        <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => chooseScreenshot(event.target.files?.[0] ?? null)} />
        {screenshot ? <div className="grid gap-2">
          {preview && <div className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--background)]"><Image src={preview} alt="Vista previa de la captura" width={900} height={1200} unoptimized className="max-h-56 w-full object-contain" /></div>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={readScreenshot} disabled={busy}>{!reading && <IconSparkle />}<PendingLabel pending={reading} idle="Leer con IA" busyLabel="Leyendo…" variant="muted" /></button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={chooseFile}><span className="label-long">Cambiar imagen</span><span className="label-short">Cambiar</span></button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { setScreenshot(null); setNotice(""); }}>Quitar</button>
          </div>
          {reading && <p role="status" className="field-help">La IA está leyendo la captura. Puede tardar hasta dos minutos.</p>}
          {notice && !reading && <p role="status" className="banner banner-info">{notice}</p>}
        </div> : <>
          <button type="button" onClick={chooseFile}
            className={`flex w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed px-3 py-4 text-center text-[13px] ${dragging ? "border-[var(--accent)] bg-[var(--accent-bg)]" : "border-[var(--border)] hover:bg-[var(--muted-bg)]"}`}>
            <IconImage size={20} className="text-[var(--muted)]" />
            <span className="font-medium"><span className="label-long">Arrastrá, pegá o elegí una captura</span><span className="label-short">Elegí o pegá una captura</span></span>
            <span className="text-xs text-[var(--muted)]">JPG, PNG o WebP, hasta 4 MB</span>
          </button>
          <p className="field-help">Con la captura cargada, &quot;Leer con IA&quot; completa los datos por vos.</p>
        </>}
      </div>
    </form>
    {dialog}
  </Dialog>;
}
