import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { canManageSocialAccountDocs } from "@/lib/auth/roles";
import { PageHeader } from "@/components/page-header";
import { NewAccountForm } from "./new-account-form";

export const dynamic = "force-dynamic";

export default async function NewAccountPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canManageSocialAccountDocs(session)) {
    redirect("/accounts");
  }

  return (
    <div>
      <PageHeader title="Nueva cuenta" backHref="/accounts" backLabel="Cuentas" />
      <NewAccountForm />
    </div>
  );
}
