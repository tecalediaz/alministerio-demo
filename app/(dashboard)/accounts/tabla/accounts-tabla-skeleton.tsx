import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";

/** Pestañas y tabla mientras llegan los datos. */
export function AccountsTablaTableSkeleton() {
  return (
    <div className="space-y-3" role="status">
      <span className="sr-only">Cargando…</span>
      <div className="flex gap-4 border-b border-[var(--border)] pb-2" aria-hidden>
        <div className="skeleton h-5 w-36" />
        <div className="skeleton h-5 w-20" />
        <div className="skeleton h-5 w-20 max-sm:hidden" />
        <div className="skeleton h-5 w-24 max-sm:hidden" />
      </div>
      <div className="card space-y-3 p-3" aria-hidden>
        <div className="skeleton h-6 w-full" />
        <div className="skeleton h-6 w-full" />
        <div className="skeleton h-6 w-full" />
        <div className="skeleton h-6 w-2/3" />
      </div>
    </div>
  );
}

function PageSkeleton({ title }: { title: ReactNode }) {
  return (
    <div className="min-w-0 space-y-3">
      <PageHeader title={title} backHref="/accounts" />
      <AccountsTablaTableSkeleton />
    </div>
  );
}

/** Carga de `/accounts/tabla`. */
export function AccountsTablaIndexPageSkeleton() {
  return <PageSkeleton title="Cuentas: tabla" />;
}

/** Carga de `/accounts/tabla/[id]`: todavía no se conoce el nombre de la cuenta. */
export function AccountsTablaAccountPageSkeleton() {
  return (
    <PageSkeleton
      title={
        <>
          <span className="sr-only">Cuenta</span>
          <span aria-hidden className="skeleton inline-block h-6 w-48 max-w-full align-middle" />
        </>
      }
    />
  );
}
