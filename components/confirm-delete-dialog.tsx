"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { handleFocusTrap } from "@/lib/focus-trap";
import { PendingLabel } from "@/components/button-spinner";
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
} from "@/lib/ui/styles";

/**
 * Diálogo de confirmación (mismo patrón que cuentas, tablas, etc.).
 * `intent="primary"` para acciones no destructivas como archivar.
 */
export function ConfirmDeleteDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  cancelButtonText = "Cancelar",
  confirmButtonText = "Eliminar",
  pendingButtonText = "Eliminando…",
  pending = false,
  error = null,
  titleId = "confirm-delete-title",
  overlayClassName = "fixed inset-0 z-[100] flex items-center justify-center bg-[var(--overlay)] p-4",
  intent = "destructive",
  portalContainerId,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  /** Si se omite, no se muestra párrafo bajo el título. */
  description?: ReactNode;
  cancelButtonText?: string;
  confirmButtonText?: string;
  pendingButtonText?: string;
  pending?: boolean;
  error?: string | null;
  titleId?: string;
  overlayClassName?: string;
  intent?: "destructive" | "primary";
  portalContainerId?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement;
    const host = portalContainerId ? document.getElementById(portalContainerId) : null;
    const previousZIndex = host?.style.zIndex;
    const scroller = host?.querySelector<HTMLElement>(".dashboard-main-scroll");
    const previousOverflow = scroller?.style.overflow;
    if (host) host.style.zIndex = "100";
    if (scroller) scroller.style.overflow = "hidden";
    return () => {
      if (host) host.style.zIndex = previousZIndex ?? "";
      if (scroller) scroller.style.overflow = previousOverflow ?? "";
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [open, portalContainerId]);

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
      if (e.key === "Escape" && !pending) {
        e.preventDefault();
        onClose();
        return;
      }
      handleFocusTrap(e, panelRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pending, onClose]);

  if (!open) return null;
  const portalHost = portalContainerId ? document.getElementById(portalContainerId) : document.body;
  if (!portalHost) return null;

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
        className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id={titleId}
          className="text-pretty text-xl font-bold tracking-tight text-[var(--foreground)]"
        >
          {title}
        </h2>
        {description ? (
          <div className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
            {description}
          </div>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-md bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)]"
          >
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className={btnSecondary}
          >
            {cancelButtonText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className={intent === "destructive" ? btnDanger : btnPrimary}
          >
            <PendingLabel
              pending={pending}
              idle={confirmButtonText}
              busyLabel={pendingButtonText}
              variant="primary"
            />
          </button>
        </div>
      </div>
    </div>,
    portalHost,
  );
}
