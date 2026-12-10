"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { handleFocusTrap } from "@/lib/focus-trap";
import { btnGhost } from "@/lib/ui/styles";

export function MessageScreenshotDialog({ id, caseNumber, onClose, onError }: { id: string; caseNumber: number; onClose: () => void; onError: (error: string) => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const main = document.getElementById("dashboard-main");
    const previousZIndex = main?.style.zIndex;
    if (main) main.style.zIndex = "100";
    const scroller = document.querySelector<HTMLElement>("#dashboard-main .dashboard-main-scroll");
    const overflow = scroller?.style.overflow;
    if (scroller) scroller.style.overflow = "hidden";
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close.current(); }
      else handleFocusTrap(event, panel.current);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (scroller) scroller.style.overflow = overflow ?? "";
      if (main) main.style.zIndex = previousZIndex ?? "";
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);
  const host = document.getElementById("dashboard-main");
  if (!host) return null;
  return createPortal(<div className="absolute inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4" style={{ backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }} onClick={onClose}>
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={`captura-title-${id}`} className="liquid-glass flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl p-4 sm:p-5" onClick={(event) => event.stopPropagation()}>
      <div className="mb-3 flex shrink-0 items-center justify-between gap-3"><h2 id={`captura-title-${id}`} className="font-semibold">Captura · M-{caseNumber}</h2>
        <button type="button" className={`${btnGhost} !size-9 !p-0`} aria-label="Cerrar captura" onClick={onClose}><svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div>
      <div className="min-h-0 overflow-y-auto rounded-xl bg-[var(--background)]"><Image src={`/api/mensajes/${id}/captura`} onError={() => onError("No pudimos cargar la captura. Revisá tu conexión y volvé a abrirla. Si el mensaje fue eliminado, actualizá la página.")} alt={`Captura del mensaje M-${caseNumber}`} width={1000} height={1200} unoptimized className="max-h-[calc(100dvh-8rem)] w-full object-contain" /></div>
    </div>
  </div>, host);
}
