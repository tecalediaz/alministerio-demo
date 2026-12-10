
import { PendingLink } from "@/components/pending-link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { getAccountsTablaColumnPrefsForUser } from "@/app/actions/accounts-tabla-prefs";
import { getSocialAccountForDataTableById } from "@/app/actions/social-account-docs";
import {
  canAccessAccountsDataTable,
  canManageSocialAccountDocs,
} from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/page-header";
import { btnSecondary } from "@/lib/ui/styles";
import { AccountsDataTableClient } from "../accounts-data-table-client";
import { AccountsTablaAccountPageSkeleton } from "../accounts-tabla-skeleton";
import type { SerializedAccountTableRow } from "../accounts-tabla-types";

export const dynamic = "force-dynamic";

const uuidZ = z.string().uuid();

async function TablaSingleAccountBody({ id }: { id: string }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canAccessAccountsDataTable(session)) {
    redirect("/accounts");
  }

  const [row, initialColumnPrefs] = await Promise.all([
    getSocialAccountForDataTableById(id),
    getAccountsTablaColumnPrefsForUser(),
  ]);
  if (!row) {
    redirect("/accounts");
  }

  const isAdmin = canManageSocialAccountDocs(session);

  const serialized: SerializedAccountTableRow[] = [
    {
      id: row.id,
      slug: row.slug,
      name: row.name,
      updatedAt: row.updatedAt.toISOString(),
      doc: row.doc,
    },
  ];

  return (
    <div className="mx-auto max-w-[1400px] space-y-4">
      <PageHeader
        title={`Cuentas · ${row.name}`}
        actions={
          <>
            <PendingLink href="/accounts/tabla" prefetch className={btnSecondary}>
              Todas
            </PendingLink>
            <PendingLink href="/accounts" prefetch className={btnSecondary}>
              Volver
            </PendingLink>
          </>
        }
      />

      <AccountsDataTableClient
        rows={serialized}
        isAdmin={isAdmin}
        initialColumnPrefs={initialColumnPrefs}
      />
    </div>
  );
}

export default async function AccountsDataTableAccountPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  if (!canAccessAccountsDataTable(session)) {
    redirect("/accounts");
  }

  const { id } = await params;
  const parsed = uuidZ.safeParse(id);
  if (!parsed.success) {
    redirect("/accounts");
  }

  return (
    <Suspense fallback={<AccountsTablaAccountPageSkeleton />}>
      <TablaSingleAccountBody id={parsed.data} />
    </Suspense>
  );
}
