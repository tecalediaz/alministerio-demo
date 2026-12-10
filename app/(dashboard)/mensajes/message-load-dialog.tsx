"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { handleFocusTrap } from "@/lib/focus-trap";
import type { MessageLoadDetails } from "@/lib/messages/load-details";
import { btnGhost, dialogPanelClass } from "@/lib/ui/styles";

export function MessageLoadDialog({ caseNumber, details, onClose }: { caseNumber: number; details: MessageLoadDetails; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const titleId = useId();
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
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} className={dialogPanelClass} onClick={(event) => event.stopPropagation()}>
      <div className="flex items-start justify-between gap-3">
        <h2 id={titleId} className="text-xl font-semibold">Carga de M-{caseNumber}</h2>
        <button type="button" className={`${btnGhost} !size-9 shrink-0 !p-0`} onClick={onClose} aria-label="Cerrar">
          <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <dl className="mt-4 grid gap-4 text-sm">
        <div>
          <dt className="text-xs text-[var(--muted)]">{details.whoLabel}</dt>
          <dd className="mt-1 break-words font-medium">{details.whoValue}</dd>
          {details.whoNote ? <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{details.whoNote}</p> : null}
        </div>
        <div>
          <dt className="text-xs text-[var(--muted)]">Fecha</dt>
          <dd className="mt-1">{details.date}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--muted)]">Hora</dt>
          <dd className="mt-1">{details.time}</dd>
        </div>
      </dl>
    </div>
  </div>, host);
}
