/** Esqueleto genérico del área principal mientras carga una sección. */
export function DashboardPageSkeleton() {
  return (
    <div className="w-full" aria-busy="true" aria-live="polite">
      <p className="sr-only">Cargando sección…</p>
      <div className="skeleton h-6 w-40" />
      <div className="skeleton mt-4 h-9 w-full max-w-md" />
      <div className="card mt-4 overflow-hidden">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="flex items-center gap-3 border-b border-[var(--border-soft)] px-3.5 py-3 last:border-0">
            <div className="skeleton h-4 w-1/3" />
            <div className="skeleton h-4 w-1/5" />
            <div className="skeleton ml-auto h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
