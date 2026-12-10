import Link from "next/link";

/** Solo el bloque pesado (tabla + secciones); el encabezado ya está pintado arriba. */
export function AccountsTablaTableSkeleton() {
  return (
    <div
      className="animate-pulse space-y-6 pb-8"
      aria-hidden
    >
      <div className="flex flex-wrap gap-4 border-b border-[var(--border)]/60 pb-4">
        <div className="h-5 w-44 rounded bg-[var(--muted-bg)]/70" />
        <div className="h-5 w-36 rounded bg-[var(--muted-bg)]/70" />
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="h-4 w-16 rounded bg-[var(--muted-bg)]/60" />
        <div className="h-4 w-14 rounded bg-[var(--muted-bg)]/60" />
        <div className="h-4 w-20 rounded bg-[var(--muted-bg)]/60" />
      </div>
      <div className="space-y-3">
        <div className="h-5 w-32 rounded bg-[var(--muted-bg)]/80" />
        <div className="rounded-xl border border-[var(--border)] p-3">
          <div className="space-y-2">
            <div className="h-8 w-full rounded bg-[var(--muted-bg)]/50" />
            <div className="h-8 w-full rounded bg-[var(--muted-bg)]/40" />
            <div className="h-8 max-w-2xl rounded bg-[var(--muted-bg)]/40" />
          </div>
        </div>
      </div>
      <div className="space-y-3">
        <div className="h-5 w-24 rounded bg-[var(--muted-bg)]/80" />
        <div className="rounded-xl border border-[var(--border)] p-3">
          <div className="h-24 w-full rounded bg-[var(--muted-bg)]/40" />
        </div>
      </div>
    </div>
  );
}

/** Navegación a `/accounts/tabla` (loading.tsx del segmento). */
export function AccountsTablaIndexPageSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] space-y-4">
      <div className="flex animate-pulse items-center justify-between gap-3 border-b border-[var(--border)]/60 pb-3">
        <div className="h-7 w-48 rounded-lg bg-[var(--muted-bg)]/70 sm:w-56" />
        <div className="h-9 w-20 shrink-0 rounded-lg bg-[var(--muted-bg)]/70" />
      </div>
      <AccountsTablaTableSkeleton />
    </div>
  );
}

/** Navegación a `/accounts/tabla/[id]` (loading.tsx + encabezado con enlaces reales). */
export function AccountsTablaAccountPageSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)]/60 pb-3">
        <div className="min-w-0 animate-pulse">
          <div className="h-7 max-w-[14rem] rounded-lg bg-[var(--muted-bg)]/70" />
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            href="/accounts/tabla"
            prefetch
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--muted-bg)]/50"
          >
            Todas
          </Link>
          <Link
            href="/accounts"
            prefetch
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--muted-bg)]/50"
          >
            Volver
          </Link>
        </div>
      </div>
      <AccountsTablaTableSkeleton />
    </div>
  );
}
