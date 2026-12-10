import { cardClass, sectionClass } from "@/lib/ui/styles";

/** Esqueleto genérico del área principal mientras carga una sección. */
export function DashboardPageSkeleton() {
  return (
    <div className="w-full" aria-busy="true" aria-live="polite">
      <p className="sr-only">Cargando sección…</p>
      <header className="flex min-h-11 items-center pb-6">
        <div className="h-8 w-40 rounded-md bg-[var(--muted-bg)] xl:h-9 xl:w-52" />
      </header>
      <div className={`${sectionClass} h-20`} />
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className={`${cardClass} h-48`} />
        <div className={`${cardClass} h-48`} />
      </div>
    </div>
  );
}
