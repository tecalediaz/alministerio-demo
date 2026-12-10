import { redirect } from "next/navigation";
import { canAccessPortfoliosArea } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { hasValidAccountsGate } from "@/lib/auth/accounts-gate";
import { DEMO_ACCOUNTS_ACCESS_CODE, safeAccountsNextPath } from "@/lib/auth/accounts-gate-token";
import { isDemoMode } from "@/lib/demo/mode";
import { PageHeader } from "@/components/page-header";
import { sectionClass } from "@/lib/ui/styles";
import { AccountsGateForm } from "./accounts-gate-form";

export const dynamic = "force-dynamic";

export default async function AccountsAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canAccessPortfoliosArea(session)) redirect("/");

  const { next: nextRaw } = await searchParams;
  const nextPath = safeAccountsNextPath(nextRaw);

  if (await hasValidAccountsGate(session.sub)) {
    redirect(nextPath);
  }

  return (
    <>
      <div className="pointer-events-none select-none" aria-hidden>
        <PageHeader title="Cuentas" />
        <div className="mt-6 h-10 max-w-md rounded-full bg-[var(--muted-bg)]/70" />
        <div className={`${sectionClass} mt-6`}>
          {["w-2/3", "w-1/2", "w-3/5", "w-2/5"].map((width) => (
            <div
              key={width}
              className="border-b border-[var(--border)]/60 px-4 py-3 last:border-b-0"
            >
              <div className={`h-4 ${width} rounded bg-[var(--muted-bg)]`} />
              <div className="mt-2 h-3 w-24 rounded bg-[var(--muted-bg)]/70" />
            </div>
          ))}
        </div>
      </div>
      <AccountsGateForm nextPath={nextPath} demoCode={isDemoMode() ? DEMO_ACCOUNTS_ACCESS_CODE : undefined} />
    </>
  );
}
