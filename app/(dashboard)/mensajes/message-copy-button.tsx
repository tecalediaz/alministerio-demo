"use client";

import { useEffect, useRef, useState } from "react";
import { copyMessageText } from "@/lib/messages/clipboard";
import { btnGhost, btnPrimary, btnSecondary } from "@/lib/ui/styles";

import { MessageErrorDialog } from "./message-error-dialog";

export function MessageCopyButton({ text, label, iconOnly = false, primary = false, disabled = false, successLabel = "Copiado" }: {
  text: string; label: string; iconOnly?: boolean; primary?: boolean; disabled?: boolean; successLabel?: string;
}) {
  const [state, setState] = useState<"idle" | "copying" | "copied" | "error">("idle");
  const [showError, setShowError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; if (timer.current) clearTimeout(timer.current); };
  }, []);

  async function copy() {
    if (timer.current) clearTimeout(timer.current);
    setState("copying");
    const ok = await copyMessageText(text);
    if (!mounted.current) return;
    setState(ok ? "copied" : "error");
    if (!ok) setShowError(true);
    timer.current = setTimeout(() => setState("idle"), ok ? 2500 : 4500);
  }

  const copied = state === "copied";
  const statusLabel = copied ? successLabel : state === "error" ? "No se pudo copiar. Reintentar" : label;
  return <><button type="button" onClick={copy} disabled={disabled || state === "copying"}
    className={`${iconOnly ? `${btnGhost} !size-9 !p-0` : primary ? btnPrimary : btnSecondary} ${copied ? iconOnly || !primary ? "!text-[var(--success)]" : "" : iconOnly ? "text-[var(--muted)]" : ""}`}
    aria-label={iconOnly ? `${statusLabel}${copied ? `: ${label}` : ""}` : undefined} title={statusLabel}>
    <span className="relative size-4 shrink-0" aria-hidden="true">
      <svg className={`absolute inset-0 size-4 transition-[opacity,transform] duration-200 motion-reduce:transition-none ${copied ? "scale-75 opacity-0" : "scale-100 opacity-100"} ${state === "copying" ? "animate-pulse motion-reduce:animate-none" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4" /></svg>
      <svg className={`absolute inset-0 size-4 transition-[opacity,transform] duration-200 motion-reduce:transition-none ${copied ? "scale-100 opacity-100" : "scale-75 opacity-0"}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" strokeDasharray="24" strokeDashoffset={copied ? 0 : 24} className="transition-[stroke-dashoffset] duration-300 motion-reduce:transition-none" /></svg>
    </span>
    {!iconOnly && <span>{state === "copying" ? "Copiando…" : statusLabel}</span>}
    <span className="sr-only" role="status">{copied ? successLabel : state === "error" ? "No se pudo copiar. Intentá nuevamente." : ""}</span>
  </button>{showError && <MessageErrorDialog error="No pudimos copiar el texto al portapapeles. Revisá los permisos del navegador o seleccioná el texto y copialo manualmente." onClose={() => setShowError(false)} />}</>;
}
