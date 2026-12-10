"use client";

import { PendingLink } from "@/components/pending-link";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useLayoutEffect, useMemo, useState } from "react";
import {
  clearLastCreatedAccount,
  readLastCreatedAccount,
  type AccountsLastCreatedStored,
} from "@/lib/accounts-last-created-storage";
import { EmptyState } from "@/components/empty-state";
import { btnPrimary, cardClass, sectionClass } from "@/lib/ui/styles";

export type AccountsListRowProps = {
  id: string;
  slug: string;
  name: string;
  updatedAt: string;
};

function matchesQuery(row: Pick<AccountsListRowProps, "name" | "slug">, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return row.name.toLowerCase().includes(t) || row.slug.toLowerCase().includes(t);
}

export function AccountsListSection({
  rows,
  q,
  isAdmin,
  canTabla,
}: {
  rows: AccountsListRowProps[];
  q?: string;
  isAdmin: boolean;
  canTabla: boolean;
}) {
  const router = useRouter();
  const [pendingCreate, setPendingCreate] = useState<AccountsLastCreatedStored | null>(null);

  useLayoutEffect(() => {
    const stored = readLastCreatedAccount();
    if (!stored) return;
    setPendingCreate(stored);
    startTransition(() => router.refresh());
  }, [router]);

  const mergedRows = useMemo(() => {
    const query = q?.trim() ?? "";
    if (!pendingCreate) return rows;
    if (rows.some((r) => r.id === pendingCreate.id)) return rows;
    if (query && !matchesQuery(pendingCreate, query)) return rows;
    const head: AccountsListRowProps = {
      id: pendingCreate.id,
      slug: pendingCreate.slug,
      name: pendingCreate.name,
      updatedAt: new Date(pendingCreate.savedAt).toISOString(),
    };
    return [head, ...rows];
  }, [rows, pendingCreate, q]);

  useLayoutEffect(() => {
    if (!pendingCreate) return;
    if (rows.some((r) => r.id === pendingCreate.id)) {
      clearLastCreatedAccount();
      setPendingCreate(null);
    }
  }, [rows, pendingCreate]);

  if (mergedRows.length === 0) {
    return (
      <div className={`${cardClass} mt-6 overflow-hidden`}>
        <EmptyState
          title={q?.trim() ? "Sin coincidencias" : "Todavía no hay cuentas"}
          description={
            q?.trim()
              ? "No hay cuentas que coincidan con la búsqueda."
              : isAdmin
                ? "Creá la primera para empezar a gestionar perfiles y redes."
                : "Todavía no hay cuentas cargadas."
          }
          action={
            isAdmin && !q?.trim() ? (
              <PendingLink variant="primary" href="/accounts/new" className={btnPrimary}>
                Crear primera cuenta
              </PendingLink>
            ) : null
          }
        />
      </div>
    );
  }

  return (
    <ul className={`${sectionClass} mt-6`}>
      {mergedRows.map((row, index) => {
        const inner = (
          <>
            <span className="block truncate text-sm font-medium text-[var(--foreground)]">
              {row.name}
            </span>
            <span className="mt-0.5 block truncate font-mono text-xs text-[var(--muted)]">
              {row.slug}
            </span>
          </>
        );
        const pad = `block px-4 py-3 ${index < mergedRows.length - 1 ? "border-b border-[var(--border)]/60" : ""}`;
        return (
          <li key={row.id}>
            {canTabla ? (
              <Link
                href={`/accounts/tabla/${row.id}`}
                prefetch
                className={`${pad} outline-none transition-colors hover:bg-[var(--muted-bg)]/40 focus-visible:bg-[var(--muted-bg)]/40`}
                aria-label={`Abrir vista tabular de ${row.name}`}
              >
                {inner}
              </Link>
            ) : (
              <div className={pad}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
