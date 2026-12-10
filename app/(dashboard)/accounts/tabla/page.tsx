
import { PendingLink } from "@/components/pending-link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAccountsTablaColumnPrefsForUser } from "@/app/actions/accounts-tabla-prefs";
import { listSocialAccountsForDataTable } from "@/app/actions/social-account-docs";
import {
  canAccessAccountsDataTable,
  canManageSocialAccountDocs,
} from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/page-header";
import { btnSecondary } from "@/lib/ui/styles";
import { AccountsDataTableClient } from "./accounts-data-table-client";
import { AccountsTablaTableSkeleton } from "./accounts-tabla-skeleton";
import type { SerializedAccountTableRow } from "./accounts-tabla-types";

export const dynamic = "force-dynamic";

async function TablaAllAccountsBody({ isAdmin }: { isAdmin: boolean }) {
  const [rows, initialColumnPrefs] = await Promise.all([
    listSocialAccountsForDataTable(),
    getAccountsTablaColumnPrefsForUser(),
  ]);
  const serialized: SerializedAccountTableRow[] = rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    updatedAt: r.updatedAt.toISOString(),
    doc: r.doc,
  }));

  return (
    <AccountsDataTableClient
      rows={serialized}
      isAdmin={isAdmin}
      initialColumnPrefs={initialColumnPrefs}
    />
  );
}

export default async function AccountsDataTablePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (!canAccessAccountsDataTable(session)) {
    redirect("/accounts");
  }

  const isAdmin = canManageSocialAccountDocs(session);

  return (
    <div className="mx-auto max-w-[1400px] space-y-4">
      <PageHeader
        title="Cuentas · Tabla"
        actions={
          <PendingLink href="/accounts" prefetch className={btnSecondary}>
            Volver
          </PendingLink>
        }
      />

      <Suspense fallback={<AccountsTablaTableSkeleton />}>
        <TablaAllAccountsBody isAdmin={isAdmin} />
      </Suspense>
    </div>
  );
}
