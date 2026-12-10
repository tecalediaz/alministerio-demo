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
import { IconChevronRight, IconPlus } from "@/components/ui/icons";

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

  const query = q?.trim() ?? "";

  if (mergedRows.length === 0) {
    return (
      <div className="card mt-3">
        {query ? (
          <EmptyState
            title={`No hay cuentas que coincidan con «${query}»`}
            description="Se busca en el nombre, el identificador y el contenido de cada cuenta."
            action={
              <Link href="/accounts" className="btn btn-secondary">
                Limpiar búsqueda
              </Link>
            }
          />
        ) : (
          <EmptyState
            title="Todavía no hay cuentas"
            description={
              isAdmin
                ? "Acá va la documentación y las credenciales de las redes de cada área."
                : "Cuando se cargue la documentación de las redes de un área, va a aparecer acá."
            }
            action={
              isAdmin ? (
                <PendingLink variant="primary" href="/accounts/new" className="btn btn-primary">
                  <span className="inline-flex items-center gap-1.5">
                    <IconPlus />
                    Crear la primera cuenta
                  </span>
                </PendingLink>
              ) : null
            }
          />
        )}
      </div>
    );
  }

  return (
    <ul className="card row-list mt-3">
      {mergedRows.map((row) => {
        const text = (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-[var(--foreground)]">
              {row.name}
            </span>
            <span className="block truncate text-xs text-[var(--muted)]">{row.slug}</span>
          </span>
        );
        return (
          <li key={row.id}>
            {canTabla ? (
              <Link
                href={`/accounts/tabla/${row.id}`}
                className="row outline-none focus-visible:bg-[var(--muted-bg)]"
                aria-label={`Abrir la cuenta ${row.name}`}
              >
                {text}
                <IconChevronRight className="shrink-0 text-[var(--muted)]" />
              </Link>
            ) : (
              <div className="row">{text}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
