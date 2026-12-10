"use client";

import { useEffect, useRef, useState } from "react";
import { IconCheck, IconCopy } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { copyMessageText } from "@/lib/messages/clipboard";

/**
 * Copia un texto al portapapeles. El resultado se ve en el propio botón; si falla, además avisa con un toast.
 * `compact`: en celular queda solo el ícono (el texto pasa a lectores de pantalla).
 * `onCopied` corre solo si el texto llegó al portapapeles.
 */
export function MessageCopyButton({ text, label, shortLabel, iconOnly = false, primary = false, small = false, compact = false, disabled = false, successLabel = "Copiado", onCopied }: {
  text: string; label: string; shortLabel?: string; iconOnly?: boolean; primary?: boolean; small?: boolean; compact?: boolean; disabled?: boolean; successLabel?: string; onCopied?: () => void;
}) {
  const toast = useToast();
  const [state, setState] = useState<"idle" | "copying" | "copied">("idle");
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
    if (!ok) {
      setState("idle");
      toast.error("No se pudo copiar. Revisá los permisos del navegador o seleccioná el texto y copialo a mano.");
      return;
    }
    setState("copied");
    onCopied?.();
    timer.current = setTimeout(() => setState("idle"), 2500);
  }

  const copied = state === "copied";
  const className = [
    "btn",
    iconOnly ? "btn-ghost btn-icon" : primary ? "btn-primary" : "btn-secondary",
    small ? "btn-sm" : "",
    copied && !primary ? "text-[var(--success)]" : iconOnly ? "text-[var(--muted)]" : "",
  ].filter(Boolean).join(" ");

  return (
    <button
      type="button"
      onClick={copy}
      disabled={disabled || state === "copying"}
      className={className}
      aria-label={iconOnly ? (copied ? `${successLabel}: ${label}` : label) : undefined}
      title={iconOnly || compact ? (copied ? successLabel : label) : undefined}
    >
      {copied ? <IconCheck /> : <IconCopy />}
      {!iconOnly && (copied
        ? <span className={compact ? "max-sm:sr-only" : undefined}>{successLabel}</span>
        : shortLabel
          ? <><span className="label-long">{label}</span><span className="label-short">{shortLabel}</span></>
          : <span className={compact ? "max-sm:sr-only" : undefined}>{label}</span>)}
      <span className="sr-only" role="status">{copied ? successLabel : ""}</span>
    </button>
  );
}
