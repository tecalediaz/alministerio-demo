import Link from "next/link";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/icons";

/** Paginación con enlaces. En celular "Página anterior/siguiente" se acorta a "Anterior/Siguiente". */
export function Pagination({
  prevHref,
  nextHref,
  summary,
  className = "",
}: {
  prevHref?: string | null;
  nextHref?: string | null;
  /** Ej. "1–50 de 320" o "Página 2 de 7". */
  summary?: string;
  className?: string;
}) {
  if (!prevHref && !nextHref) return summary ? <p className={`text-[13px] text-[var(--muted)] ${className}`}>{summary}</p> : null;
  const side = "btn btn-secondary btn-sm";
  return (
    <nav aria-label="Paginación" className={`flex items-center justify-between gap-3 ${className}`.trim()}>
      {prevHref ? (
        <Link href={prevHref} className={side}><IconChevronLeft size={14} /><span className="label-long">Página anterior</span><span className="label-short">Anterior</span></Link>
      ) : <span className={`${side} pointer-events-none opacity-40`} aria-hidden><IconChevronLeft size={14} /><span className="label-long">Página anterior</span><span className="label-short">Anterior</span></span>}
      {summary ? <p className="min-w-0 truncate text-[13px] text-[var(--muted)]">{summary}</p> : null}
      {nextHref ? (
        <Link href={nextHref} className={side}><span className="label-long">Página siguiente</span><span className="label-short">Siguiente</span><IconChevronRight size={14} /></Link>
      ) : <span className={`${side} pointer-events-none opacity-40`} aria-hidden><span className="label-long">Página siguiente</span><span className="label-short">Siguiente</span><IconChevronRight size={14} /></span>}
    </nav>
  );
}
