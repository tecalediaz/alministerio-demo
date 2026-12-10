"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { handleFocusTrap } from "@/lib/focus-trap";
import { IconX } from "@/components/ui/icons";

/**
 * Diálogo único del panel.
 * - `variant="dialog"`: centrado; en celular sube desde abajo.
 * - `variant="panel"`: panel lateral derecho para crear/editar; en celular ocupa la pantalla.
 * Cierra con Esc y con clic afuera salvo `busy` o `dismissible={false}`.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  variant = "dialog",
  wide = false,
  busy = false,
  dismissible = true,
  initialFocus,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** Botones de acción; van al pie, alineados a la derecha. */
  footer?: ReactNode;
  variant?: "dialog" | "panel";
  wide?: boolean;
  /** Mientras hay una operación en curso no se puede cerrar. */
  busy?: boolean;
  dismissible?: boolean;
  /** Selector del elemento que recibe el foco al abrir. Por defecto, el primer campo o botón del cuerpo. */
  initialFocus?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const canClose = dismissible && !busy;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const canCloseRef = useRef(canClose);
  canCloseRef.current = canClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const timer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const target =
        (initialFocus ? panel.querySelector<HTMLElement>(initialFocus) : null) ??
        panel.querySelector<HTMLElement>(
          "[data-dialog-body] input:not([type=hidden]):not([disabled]), [data-dialog-body] textarea:not([disabled]), [data-dialog-body] select:not([disabled]), [data-dialog-body] button:not([disabled])",
        ) ??
        panel.querySelector<HTMLElement>("[data-dialog-foot] button:not([disabled])") ??
        panel;
      target.focus();
    }, 0);
    const onKey = (event: KeyboardEvent) => {
      /* Con otro diálogo encima (p. ej. una confirmación), manda el de arriba. */
      const modals = document.querySelectorAll('[aria-modal="true"]');
      if (modals.length && modals[modals.length - 1] !== panelRef.current) return;
      if (event.key === "Escape") {
        if (!canCloseRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        return;
      }
      handleFocusTrap(event, panelRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open, initialFocus]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      className={`dialog-overlay ${variant === "panel" ? "is-panel" : ""}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && canClose) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy || undefined}
        tabIndex={-1}
        className={`dialog-panel ${wide ? "is-wide" : ""}`}
      >
        <div className="dialog-head">
          <div className="min-w-0">
            <h2 id={titleId} className="dialog-title text-pretty">{title}</h2>
            {description ? <p className="mt-0.5 text-[13px] text-[var(--muted)]">{description}</p> : null}
          </div>
          {dismissible ? (
            <button type="button" aria-label="Cerrar" disabled={busy} onClick={onClose} className="btn btn-ghost btn-icon -mr-1.5 shrink-0">
              <IconX size={18} />
            </button>
          ) : null}
        </div>
        {children != null ? <div data-dialog-body className="dialog-body">{children}</div> : null}
        {footer ? <div data-dialog-foot className="dialog-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
