import { redirect } from "next/navigation";
import { canAccessPortfoliosArea } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { hasValidAccountsGate } from "@/lib/auth/accounts-gate";
import { safeAccountsNextPath } from "@/lib/auth/accounts-gate-token";
import { DEMO_ACCOUNTS_ACCESS_CODE } from "@/lib/auth/accounts-access-code";
import { isDemoMode } from "@/lib/demo/mode";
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
    <div className="mx-auto w-full max-w-sm pt-4 sm:pt-16">
      <AccountsGateForm nextPath={nextPath} demoCode={isDemoMode() ? DEMO_ACCOUNTS_ACCESS_CODE : undefined} />
    </div>
  );
}
