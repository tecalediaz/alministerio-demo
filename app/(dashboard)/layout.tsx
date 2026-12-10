import {AreaWorkspaceProvider} from "@/components/areas/area-workspace-provider";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DashboardScrollArea } from "@/components/dashboard-scroll-area";
import { SettingsUiProvider } from "@/components/settings-dialog";
import { MobileNavigation, Sidebar } from "@/components/sidebar";
import { SkipLink } from "@/components/skip-link";
import { ToastProvider } from "@/components/ui/toast";
import { getSession } from "@/lib/auth/session";
import { loadSessionUser } from "@/lib/auth/session-user";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { formatArPhoneDisplay } from "@/lib/phone-ar";
import { NoAccessNotice } from "./no-access-notice";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const [cookieStore, areas, profile] = await Promise.all([
    cookies(),
    loadAreaOptions(),
    loadSessionUser(session.sub),
  ]);

  const collapsedPref =
    cookieStore.get("alministerio-sidebar-collapsed")?.value === "1";
  const displayName = profile?.displayName?.trim() ?? "";
  const phoneDisplay = formatArPhoneDisplay(profile?.phone ?? null) || "—";

  return (
    <ToastProvider><Suspense fallback={null}><NoAccessNotice /></Suspense><AreaWorkspaceProvider session={session} areas={areas}><SettingsUiProvider
      profile={{ email: session.email, displayName, phoneDisplay }}
    >
      <div className="relative flex h-dvh min-h-dvh min-w-0 max-w-[100%] overflow-hidden bg-[var(--background)] md:h-screen md:min-h-screen">
        <SkipLink />
        <Sidebar session={session} areas={areas} initialCollapsed={collapsedPref} />
        <main
          id="dashboard-main"
          tabIndex={-1}
          className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden outline-none"
        >
          <MobileNavigation session={session} areas={areas} />
          <DashboardScrollArea className="dashboard-main-scroll min-w-0 flex-1 overflow-x-hidden">
            {children}
          </DashboardScrollArea>
        </main>
      </div>
    </SettingsUiProvider></AreaWorkspaceProvider></ToastProvider>
  );
}
