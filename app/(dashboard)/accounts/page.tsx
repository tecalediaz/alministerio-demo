import Link from "next/link";
import { redirect } from "next/navigation";
import { listSocialAccountDocsForPage } from "@/app/actions/social-account-docs";
import { PageHeader } from "@/components/page-header";
import { PendingLink } from "@/components/pending-link";
import { IconPlus } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";
import { SearchInput } from "@/components/ui/search-input";
import {
  canAccessAccountsDataTable,
  canManageSocialAccountDocs,
} from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { AccountsListSection } from "./accounts-list-section";

export const dynamic = "force-dynamic";

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { q } = await searchParams;
  const query = q?.trim() ?? "";
  const rows = await listSocialAccountDocsForPage(q);
  const listRows = rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    updatedAt: r.updatedAt.toISOString(),
  }));
  const isAdmin = canManageSocialAccountDocs(session);
  const canTabla = canAccessAccountsDataTable(session);

  const count = listRows.length;
  const description = query
    ? `${count} ${count === 1 ? "resultado" : "resultados"} para «${query}»`
    : count > 0
      ? `${count} ${count === 1 ? "cuenta" : "cuentas"}`
      : undefined;

  return (
    <div>
      <PageHeader
        title="Cuentas"
        description={description}
        actions={
          canTabla || isAdmin ? (
            <>
              {canTabla ? (
                <PendingLink href="/accounts/tabla" prefetch className="btn btn-secondary">
                  <ShortLabel long="Ver todas en tabla" short="Tabla" />
                </PendingLink>
              ) : null}
              {isAdmin ? (
                <PendingLink variant="primary" href="/accounts/new" className="btn btn-primary">
                  <span className="inline-flex items-center gap-1.5">
                    <IconPlus />
                    <ShortLabel long="Nueva cuenta" short="Nueva" />
                  </span>
                </PendingLink>
              ) : null}
            </>
          ) : undefined
        }
      />

      <form method="get" role="search" className="toolbar mt-4">
        <SearchInput
          name="q"
          defaultValue={q ?? ""}
          placeholder="Buscar por nombre, identificador o contenido"
          aria-label="Buscar cuentas por nombre, identificador o contenido"
          className="min-w-0 flex-1 sm:max-w-md"
        />
        <button type="submit" className="btn btn-secondary">
          Buscar
        </button>
        {query ? (
          <Link href="/accounts" className="btn btn-ghost">
            Limpiar
          </Link>
        ) : null}
      </form>

      <AccountsListSection rows={listRows} q={q} isAdmin={isAdmin} canTabla={canTabla} />
    </div>
  );
}
