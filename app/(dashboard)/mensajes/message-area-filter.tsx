"use client";

import { useEffect, useRef, useState } from "react";
import { messageAreaPills } from "@/lib/messages/unanswered";
import { btnGhost, btnSecondary } from "@/lib/ui/styles";

function unansweredLabel(name: string, count: number) {
  if (count <= 0) return undefined;
  const noun = count === 1 ? "consulta sin respuesta" : "consultas sin respuesta";
  return `${name}, ${count} ${noun}`;
}

export function MessageAreaFilter({
  accounts,
  unansweredByAccount,
  totalUnanswered,
  selected,
  onSelect,
}: {
  accounts: { id: string; name: string }[];
  unansweredByAccount: ReadonlyMap<string, number>;
  totalUnanswered: number;
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ overflow: false, left: false, right: false });
  const unansweredKey = `${totalUnanswered}:${accounts.map((account) => `${account.id}:${unansweredByAccount.get(account.id) ?? 0}`).join(",")}`;
  useEffect(() => {
    const node = strip.current;
    if (!node) return;
    const update = () => setEdges({ overflow: node.scrollWidth > node.clientWidth + 1, left: node.scrollLeft > 1, right: node.scrollLeft + node.clientWidth < node.scrollWidth - 1 });
    update();
    const resize = new ResizeObserver(update);
    resize.observe(node);
    node.addEventListener("scroll", update, { passive: true });
    return () => { resize.disconnect(); node.removeEventListener("scroll", update); };
  }, [unansweredKey]);
  function move(direction: number) {
    const node = strip.current;
    if (node) node.scrollBy({ left: direction * node.clientWidth * 0.7, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  const options = messageAreaPills(accounts, unansweredByAccount, totalUnanswered);
  return <nav aria-label="Filtrar mensajes por área" className="isolate flex min-w-0 items-center gap-2">
    {edges.overflow && <button type="button" className={`${btnGhost} !size-9 shrink-0 !p-0`} aria-label="Ver áreas anteriores" disabled={!edges.left} onClick={() => move(-1)}><svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg></button>}
    <div className="relative min-w-0 flex-1 overflow-hidden">
      <div ref={strip} className="flex min-w-0 gap-2 overflow-x-auto px-3 pt-3 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {options.map((account) => <button type="button" key={account.id ?? "all"} aria-pressed={selected === account.id} aria-label={unansweredLabel(account.name, account.unanswered)} onClick={(event) => { onSelect(account.id); event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }} className={`${btnSecondary} relative shrink-0 ${selected === account.id ? "!bg-[var(--accent)]/10 !text-[var(--accent)]" : ""}`}>
          {account.name}
          {account.unanswered > 0 ? <span aria-hidden="true" className="pointer-events-none absolute -right-1.5 -top-1.5 z-20 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-xs font-semibold leading-none tabular-nums text-[var(--accent-fg)] ring-2 ring-[var(--background)]">{account.unanswered}</span> : null}
        </button>)}
      </div>
      <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[var(--background)] to-transparent transition-opacity duration-200 ${edges.left ? "opacity-100" : "opacity-0"}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[var(--background)] to-transparent transition-opacity duration-200 ${edges.right ? "opacity-100" : "opacity-0"}`} />
    </div>
    {edges.overflow && <button type="button" className={`${btnGhost} !size-9 shrink-0 !p-0`} aria-label="Ver más áreas" disabled={!edges.right} onClick={() => move(1)}><svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></button>}
  </nav>;
}
