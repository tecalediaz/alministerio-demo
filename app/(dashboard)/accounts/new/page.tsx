import Link from "next/link";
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
    <div className="mx-auto max-w-2xl">
      <Link
        href="/accounts"
        className="text-sm text-[var(--muted)] hover:text-[var(--accent)]"
      >
        ← Cuentas
      </Link>
      <PageHeader className="mt-4" title="Nueva cuenta" />
      <div className="mt-10">
        <NewAccountForm />
      </div>
    </div>
  );
}
