"use client";

import { useEffect, useRef, useState, useTransition, type ClipboardEvent, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createMessageAction, extractMessageScreenshotAction } from "@/app/actions/messages";
import { Select } from "@/components/select";
import { PendingLabel } from "@/components/button-spinner";
import { type MessagePlatform } from "@/lib/messages/workflow";
import { btnPrimary, btnSecondary, cardClass, inputClass, labelClass, textareaClass } from "@/lib/ui/styles";

const ACCOUNT_SESSION_KEY = "alministerio-messages-account-id";
const platformLabels: Record<MessagePlatform, string> = { INSTAGRAM: "Instagram", FACEBOOK: "Facebook", X: "X", TIKTOK: "TikTok" };
type Account = { id: string; name: string; platforms: MessagePlatform[] };

export function NewMessageForm({ accounts }: { accounts: Account[] }) {
  const router = useRouter();
  const [accountId, setAccountId] = useState("");
  const [platform, setPlatform] = useState("");
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(ACCOUNT_SESSION_KEY);
      const account = accounts.find((item) => item.id === saved);
      if (account) {
        setAccountId(account.id);
        if (account.platforms.length === 1) setPlatform(account.platforms[0]);
      } else if (saved) {
        sessionStorage.removeItem(ACCOUNT_SESSION_KEY);
      }
    } catch { /* Browser storage may be unavailable. */ }
  }, [accounts]);

  useEffect(() => {
    if (!screenshot) { setPreview(null); return; }
    const url = URL.createObjectURL(screenshot);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshot]);

  const current = accounts.find((account) => account.id === accountId);
  const allowedPlatforms = current?.platforms ?? [];

  function chooseAccount(value: string) {
    const account = accounts.find((item) => item.id === value);
    setAccountId(value);
    setPlatform(account?.platforms.length === 1 ? account.platforms[0] : "");
    try {
      if (value) sessionStorage.setItem(ACCOUNT_SESSION_KEY, value);
      else sessionStorage.removeItem(ACCOUNT_SESSION_KEY);
    } catch { /* The form remains usable without browser storage. */ }
  }

  function chooseScreenshot(file: File | null) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 4 * 1024 * 1024) {
      setNotice("Usá una captura JPG, PNG o WebP de hasta 4 MB.");
      return;
    }
    setScreenshot(file);
    setNotice("");
  }

  function onPaste(event: ClipboardEvent<HTMLFormElement>) {
    const image = Array.from(event.clipboardData.files).find((file) => file.type.startsWith("image/"));
    if (!image) return;
    event.preventDefault();
    chooseScreenshot(image);
  }

  function onDragEnter(event: DragEvent<HTMLElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  }

  function onDragOver(event: DragEvent<HTMLElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }

  function onDragLeave(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    chooseScreenshot(files.find((file) => file.type.startsWith("image/")) ?? files[0] ?? null);
  }

  function readScreenshot() {
    if (!screenshot) return;
    startReading(async () => {
      const form = new FormData(); form.set("screenshot", screenshot);
      form.set("accountId", accountId);
      const result = await extractMessageScreenshotAction(form);
      if ("error" in result) { setNotice(result.error); return; }
      if (result.message) setMessage(result.message);
      if (result.username) setUsername(result.username);
      if (result.platform && allowedPlatforms.includes(result.platform as MessagePlatform)) setPlatform(result.platform);
      setNotice("Revisá los datos extraídos antes de guardar.");
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("accountId", accountId); form.set("platform", platform);
    form.set("socialUsername", username); form.set("originalMessage", message);
    if (screenshot) form.set("screenshot", screenshot);
    startSaving(async () => {
      const result = await createMessageAction(form);
      if ("error" in result) { setNotice(result.error); return; }
      router.push(`/mensajes/${result.id}`); router.refresh();
    });
  }

  return <form onPaste={onPaste} onSubmit={submit} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
    <section className={`${cardClass} min-w-0 space-y-5 p-5`}><h2 className="text-lg font-semibold">Consulta</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={labelClass}><p className="mb-1">Cuenta</p><Select value={accountId} onChange={chooseAccount} options={accounts.map((account) => ({ value: account.id, label: account.name }))} placeholder="Elegí una cuenta" aria-label="Cuenta" required /></div>
        <label className={labelClass}>Usuario o nombre que escribió <input className={`${inputClass} mt-1`} value={username} onChange={(event) => setUsername(event.target.value)} placeholder="@usuario o nombre visible" required maxLength={200} /></label>
      </div>
      <fieldset className="min-w-0"><legend className="text-xs font-medium">Red social</legend>
        {current ? allowedPlatforms.length ? <div className="mt-2 flex flex-wrap gap-2">{allowedPlatforms.map((value) => <button key={value} type="button" aria-pressed={platform === value} onClick={() => setPlatform(value)} className={`${platform === value ? btnPrimary : btnSecondary} border border-[var(--border)]`}>{platformLabels[value]}</button>)}</div> : <p className="mt-2 text-sm text-[var(--muted)]">Esta cuenta no tiene redes configuradas en Cuentas.</p> : <p className="mt-2 text-sm text-[var(--muted)]">Elegí una cuenta para ver sus redes.</p>}
      </fieldset>
      <label className={labelClass}>Mensaje original <textarea className={`${textareaClass} mt-1 min-h-36`} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Pegá la consulta tal como llegó…" required maxLength={10000} /></label>
      {notice && <p role="status" className="text-sm text-[var(--muted)]">{notice}</p>}
      <div className="flex flex-wrap justify-end gap-2"><button type="submit" className={btnPrimary} disabled={saving || !accountId || !platform || !username.trim() || !message.trim()}><PendingLabel pending={saving} idle="Guardar consulta" busyLabel="Guardando…" /></button></div>
    </section>
    <section onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} className={`${cardClass} min-w-0 space-y-4 p-5 ${dragging ? "ring-2 ring-[var(--accent)]" : ""}`}>
      <h2 className="text-lg font-semibold">Captura de pantalla</h2>
      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => chooseScreenshot(event.target.files?.[0] ?? null)} />
      {!screenshot && <div className="rounded-2xl border-2 border-dashed border-[var(--border)] p-5 text-center">
        <p className="mb-3 text-sm text-[var(--muted)]">Arrastrá una imagen acá</p>
        <button type="button" className={btnSecondary} onClick={() => { if (!fileInputRef.current) return; fileInputRef.current.value = ""; fileInputRef.current.click(); }}>Elegir imagen</button>
      </div>}
      {preview && <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background)]"><Image src={preview} alt="Vista previa de la captura" width={900} height={1200} unoptimized className="max-h-96 w-full object-contain" /></div>}
      {screenshot && <div className="flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} onClick={readScreenshot} disabled={reading}><PendingLabel pending={reading} idle="Leer captura con IA" busyLabel="Leyendo…" /></button>
        <button type="button" className={btnSecondary} onClick={() => { if (!fileInputRef.current) return; fileInputRef.current.value = ""; fileInputRef.current.click(); }}>Cambiar</button>
        <button type="button" className={btnSecondary} onClick={() => setScreenshot(null)}>Quitar</button>
      </div>}
    </section>
  </form>;
}
