"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { handleFocusTrap } from "@/lib/focus-trap";
import { btnGhost, dialogPanelClass } from "@/lib/ui/styles";

export function MessageErrorDialog({ error, onClose, title = "No se pudo completar la acción" }: { error: string; onClose: () => void; title?: string }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const host = document.getElementById("dashboard-main");
    const previousZIndex = host?.style.zIndex;
    const scroller = host?.querySelector<HTMLElement>(".dashboard-main-scroll");
    const previousOverflow = scroller?.style.overflow;
    if (host) host.style.zIndex = "100";
    if (scroller) scroller.style.overflow = "hidden";
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close.current(); }
      else handleFocusTrap(event, panel.current);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (host) host.style.zIndex = previousZIndex ?? "";
      if (scroller) scroller.style.overflow = previousOverflow ?? "";
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);
  if (typeof document === "undefined") return null;
  const host = document.getElementById("dashboard-main");
  if (!host) return null;
  return createPortal(<div className="absolute inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4 backdrop-blur-[8px]" onClick={onClose}>
    <div ref={panel} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className={dialogPanelClass} onClick={event => event.stopPropagation()}>
      <div className="flex items-start justify-between gap-3">
        <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
        <button type="button" className={`${btnGhost} !size-9 shrink-0 !p-0`} onClick={onClose} aria-label="Cerrar error"><svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
      </div>
      <p id={descriptionId} className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{error}</p>
    </div>
  </div>, host);
}
