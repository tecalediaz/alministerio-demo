
import { PendingLink } from "@/components/pending-link";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountsListSection } from "./accounts-list-section";
import { listSocialAccountDocsForPage } from "@/app/actions/social-account-docs";
import {
  canAccessAccountsDataTable,
  canManageSocialAccountDocs,
} from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/page-header";
import { btnPrimary, btnSecondary, inputClass } from "@/lib/ui/styles";

export const dynamic = "force-dynamic";

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { q } = await searchParams;
  const rows = await listSocialAccountDocsForPage(q);
  const listRows = rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    updatedAt: r.updatedAt.toISOString(),
  }));
  const isAdmin = canManageSocialAccountDocs(session);
  const canTabla = canAccessAccountsDataTable(session);

  return (
    <div>
      <PageHeader
        title="Cuentas"
        actions={
          canTabla || isAdmin ? (
            <>
              {canTabla ? (
                <PendingLink href="/accounts/tabla" prefetch className={btnSecondary}>
                  <svg
                    viewBox="0 0 24 24"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="M3 6h18M3 12h18M3 18h18" />
                    <path d="M8 6v12M16 12v6" />
                  </svg>
                  Vista tabular
                </PendingLink>
              ) : null}
              {isAdmin ? (
                <PendingLink variant="primary" href="/accounts/new" className={btnPrimary}>
                  <svg
                    viewBox="0 0 24 24"
                    className="size-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  Nueva cuenta
                </PendingLink>
              ) : null}
            </>
          ) : undefined
        }
      />

      <form
        method="get"
        className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center"
        role="search"
      >
        <label className="sr-only" htmlFor="accounts-search">
          Buscar cuentas
        </label>
        <div className="relative max-w-md flex-1">
          <svg
            viewBox="0 0 24 24"
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            id="accounts-search"
            name="q"
            type="search"
            defaultValue={q ?? ""}
            placeholder="Buscar por nombre, slug o contenido…"
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className="flex gap-2">
          <button type="submit" className={btnSecondary}>
            Buscar
          </button>
          {q ? (
            <Link
              href="/accounts"
              className="inline-flex h-10 items-center rounded-full px-4 text-sm text-[var(--muted)] transition hover:text-[var(--foreground)]"
            >
              Limpiar
            </Link>
          ) : null}
        </div>
      </form>

      <AccountsListSection
        rows={listRows}
        q={q}
        isAdmin={isAdmin}
        canTabla={canTabla}
      />
    </div>
  );
}
