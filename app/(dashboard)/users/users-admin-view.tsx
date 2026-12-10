"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { badgeClass, sectionClass } from "@/lib/ui/styles";
import { PendingUserRow } from "./pending-user-row";
import { UserRoleRow } from "./user-role-row";
import type { AreaMembership } from "@/lib/auth/area-access";
import type { AreaOption } from "@/lib/areas/catalog";

export type AppRoleOptionDTO = {
  slug: string;
  name: string;
};

export type UsersPageUserDTO = {
  id: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  createdAt: string;
  /** admin | general | area | redes_sistemas */
  appRole: string;
  areaMemberships: AreaMembership[];
  /** pending | approved */
  registrationStatus: string;
};

export type UsersAdminTab = "usuarios" | "pendientes";

function sortUsers(a: UsersPageUserDTO, b: UsersPageUserDTO): number {
  const aAdmin = a.appRole === "admin" ? 0 : 1;
  const bAdmin = b.appRole === "admin" ? 0 : 1;
  if (aAdmin !== bAdmin) return aAdmin - bAdmin;
  return a.email.localeCompare(b.email);
}

function sortPending(a: UsersPageUserDTO, b: UsersPageUserDTO): number {
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

function toDate(iso: string): Date {
  return new Date(iso);
}

function TabButton({
  selected,
  count,
  children,
  onSelect,
}: {
  selected: boolean;
  count: number;
  children: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={`relative min-h-11 text-sm font-semibold uppercase tracking-wide outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
        selected
          ? "text-[var(--foreground)]"
          : "text-[var(--muted)] hover:text-[var(--foreground)]"
      }`}
    >
      {children}
      {count > 0 ? (
        <span className={`ml-2.5 align-middle ${badgeClass}`}>{count}</span>
      ) : null}
    </button>
  );
}

export function UsersAdminView({
  currentUserId,
  roles,
  areas,
  users: usersProp,
  initialTab = "usuarios",
}: {
  currentUserId: string;
  roles: AppRoleOptionDTO[];
  areas: readonly AreaOption[];
  users: UsersPageUserDTO[];
  initialTab?: UsersAdminTab;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<UsersAdminTab>(initialTab);
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set());
  const [openUserId, setOpenUserId] = useState<string | null>(null);

  const visible = useMemo(
    () => usersProp.filter((u) => !removedIds.has(u.id)),
    [usersProp, removedIds],
  );

  const pendingUsers = useMemo(
    () =>
      visible
        .filter((u) => u.registrationStatus === "pending")
        .sort(sortPending),
    [visible],
  );

  const approvedUsers = useMemo(
    () =>
      visible
        .filter((u) => u.registrationStatus !== "pending")
        .sort(sortUsers),
    [visible],
  );

  const hideUser = useCallback((userId: string) => {
    setRemovedIds((prev) => new Set(prev).add(userId));
  }, []);

  const unhideUser = useCallback((userId: string) => {
    setRemovedIds((prev) => {
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
  }, []);

  const selectTab = (next: UsersAdminTab) => {
    setTab(next);
    setOpenUserId(null);
    const url = next === "pendientes" ? "/users?tab=pendientes" : "/users";
    router.replace(url, { scroll: false });
  };

  return (
    <>
      <PageHeader title="Usuarios" />

      <section className={`${sectionClass} mt-6`}>
        <div
          role="tablist"
          aria-label="Listas de usuarios"
          className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-[var(--border)]/60 px-4"
        >
            <TabButton
              selected={tab === "usuarios"}
              count={approvedUsers.length}
              onSelect={() => selectTab("usuarios")}
            >
              Usuarios
            </TabButton>
            <TabButton
              selected={tab === "pendientes"}
              count={pendingUsers.length}
              onSelect={() => selectTab("pendientes")}
            >
              Pendientes
            </TabButton>
        </div>

        {tab === "usuarios" ? (
          <div role="tabpanel">
            {approvedUsers.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[var(--muted)]">
                No hay usuarios activos.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)]/60">
                {approvedUsers.map((u) => (
                  <UserRoleRow
                    key={u.id}
                    userId={u.id}
                    email={u.email}
                    displayName={u.displayName}
                    phone={u.phone}
                    createdAt={toDate(u.createdAt)}
                    appRole={u.appRole}
                    roles={roles}
                    areas={areas}
                    areaMemberships={u.areaMemberships}
                    currentUserId={currentUserId}
                    expanded={openUserId === u.id}
                    onToggle={() =>
                      setOpenUserId((cur) => (cur === u.id ? null : u.id))
                    }
                    onOptimisticHide={hideUser}
                  />
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div role="tabpanel">
            {pendingUsers.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[var(--muted)]">
                No hay solicitudes de registro por aceptar.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)]/60">
                {pendingUsers.map((u) => (
                  <PendingUserRow
                    key={u.id}
                    userId={u.id}
                    email={u.email}
                    displayName={u.displayName}
                    phone={u.phone}
                    createdAt={toDate(u.createdAt)}
                    roles={roles}
                    areas={areas}
                    onOptimisticHide={hideUser}
                    onOptimisticUnhide={unhideUser}
                  />
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </>
  );
}
