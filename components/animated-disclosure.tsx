"use client";

import {useEffect, useId, useState, type ReactNode} from "react";

/** Keeps content mounted for exit motion and form drafts, but inert when closed. */
export function AnimatedCollapse({open, children, id, labelledBy, animateMount = false, className = ""}: {
  open: boolean;
  children: ReactNode;
  id?: string;
  labelledBy?: string;
  animateMount?: boolean;
  className?: string;
}) {
  const [entered, setEntered] = useState(!animateMount);
  useEffect(() => {
    if (entered) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => setEntered(true)); });
    return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner); };
  }, [entered]);
  const expanded = open && entered;
  return <div id={id} role={labelledBy ? "region" : undefined} aria-labelledby={labelledBy} aria-hidden={!expanded} inert={!expanded} className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"} ${className}`}>
    <div className="min-h-0 overflow-hidden">{children}</div>
  </div>;
}

export function AnimatedDisclosure({label, children, defaultOpen = false, className = "", triggerClassName = "", indicator = true, id}: {
  label: ReactNode | ((open: boolean) => ReactNode);
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  triggerClassName?: string;
  indicator?: boolean;
  id?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const generatedId = useId();
  const contentId = `${generatedId}-content`;
  const triggerId = `${generatedId}-trigger`;
  return <div id={id} className={className}>
    <button id={triggerId} type="button" aria-expanded={open} aria-controls={contentId} onClick={() => setOpen(value => !value)} className={`flex w-full items-center gap-1 rounded-sm text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${triggerClassName}`}>
      {indicator && <svg aria-hidden="true" viewBox="0 0 12 12" className={`size-3 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-90" : ""}`} fill="currentColor"><path d="m3 1 7 5-7 5Z"/></svg>}
      {typeof label === "function" ? label(open) : label}
    </button>
    <AnimatedCollapse open={open} id={contentId} labelledBy={triggerId}>{children}</AnimatedCollapse>
  </div>;
}
