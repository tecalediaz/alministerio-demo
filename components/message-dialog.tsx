"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { handleFocusTrap } from "@/lib/focus-trap";
import { dialogPanelClass, overlayClass } from "@/lib/ui/styles";

/**
 * Diálogo informativo de una sola acción (reemplazo de `alert` nativo).
 */
export function MessageDialog({
  open,
  onClose,
  title = "Aviso",
  message,
  buttonText = "Aceptar",
  titleId = "message-dialog-title",
  overlayClassName = overlayClass,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  message: ReactNode;
  buttonText?: string;
  titleId?: string;
  overlayClassName?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      panelRef.current
        ?.querySelector<HTMLButtonElement>("button:not([disabled])")
        ?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      handleFocusTrap(e, panelRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      role="presentation"
      className={overlayClassName}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={dialogPanelClass}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id={titleId}
          className="text-pretty text-xl font-bold tracking-tight text-[var(--foreground)]"
        >
          {title}
        </h2>
        <div className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
          {message}
        </div>
        <div className="mt-6 flex flex-wrap justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] outline-none transition-opacity duration-200 hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2"
          >
            {buttonText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
