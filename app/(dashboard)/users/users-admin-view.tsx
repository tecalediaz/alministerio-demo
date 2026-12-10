"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Select } from "@/components/select";
import { SearchInput } from "@/components/ui/search-input";
import { PendingUserRow } from "./pending-user-row";
import { UserEditPanel } from "./user-edit-panel";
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

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function matchesQuery(user: UsersPageUserDTO, query: string): boolean {
  if (!query) return true;
  return normalize(`${user.email} ${user.displayName ?? ""}`).includes(query);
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
  /** Cuentas borradas o solicitudes rechazadas: se ocultan de las dos listas. */
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set());
  /** Solicitudes aprobadas: salen de Pendientes hasta que la recarga las trae como activas. */
  const [approvedIds, setApprovedIds] = useState<Set<string>>(() => new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const visible = useMemo(
    () => usersProp.filter((u) => !removedIds.has(u.id)),
    [usersProp, removedIds],
  );

  const pendingUsers = useMemo(
    () =>
      visible
        .filter((u) => u.registrationStatus === "pending" && !approvedIds.has(u.id))
        .sort(sortPending),
    [visible, approvedIds],
  );

  const approvedUsers = useMemo(
    () => visible.filter((u) => u.registrationStatus !== "pending").sort(sortUsers),
    [visible],
  );

  const query = normalize(search.trim());
  const filteredApproved = approvedUsers.filter(
    (u) => matchesQuery(u, query) && (!roleFilter || u.appRole === roleFilter),
  );
  const filteredPending = pendingUsers.filter((u) => matchesQuery(u, query));
  const filtering = Boolean(query) || (tab === "usuarios" && Boolean(roleFilter));

  const editingUser = editingId ? approvedUsers.find((u) => u.id === editingId) ?? null : null;

  const hideUser = useCallback((userId: string) => {
    setRemovedIds((prev) => new Set(prev).add(userId));
    setEditingId((current) => (current === userId ? null : current));
  }, []);

  const unhideUser = useCallback((userId: string) => {
    setRemovedIds((prev) => {
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
    setApprovedIds((prev) => {
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
  }, []);

  const markApproved = useCallback((userId: string) => {
    setApprovedIds((prev) => new Set(prev).add(userId));
  }, []);

  const selectTab = (next: UsersAdminTab) => {
    setTab(next);
    setEditingId(null);
    const url = next === "pendientes" ? "/users?tab=pendientes" : "/users";
    router.replace(url, { scroll: false });
  };

  const clearFilters = () => {
    setSearch("");
    setRoleFilter("");
  };

  const clearFiltersButton = (
    <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
      Quitar filtros
    </button>
  );

  return (
    <>
      <PageHeader
        title="Usuarios"
        description={
          approvedUsers.length === 1 ? "1 usuario activo" : `${approvedUsers.length} usuarios activos`
        }
      />

      <div role="tablist" aria-label="Listas de usuarios" className="tabs mt-3">
        <button
          type="button"
          role="tab"
          id="users-tab-activos"
          aria-controls="users-panel"
          aria-selected={tab === "usuarios"}
          className="tab"
          onClick={() => selectTab("usuarios")}
        >
          Activos
          <span className="count">{approvedUsers.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          id="users-tab-pendientes"
          aria-controls="users-panel"
          aria-selected={tab === "pendientes"}
          className="tab"
          onClick={() => selectTab("pendientes")}
        >
          Pendientes
          {pendingUsers.length > 0 ? (
            <span className="count count-alert">{pendingUsers.length}</span>
          ) : null}
        </button>
      </div>

      <div className="toolbar mt-3">
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder="Buscar por nombre o email"
          className="w-full sm:w-72"
        />
        {tab === "usuarios" ? (
          <Select
            value={roleFilter}
            onChange={setRoleFilter}
            aria-label="Filtrar por rol"
            className="w-full sm:w-56"
            options={[
              { value: "", label: "Todos los roles" },
              ...roles.map((role) => ({ value: role.slug, label: role.name })),
            ]}
          />
        ) : null}
      </div>

      <div
        id="users-panel"
        role="tabpanel"
        aria-labelledby={tab === "usuarios" ? "users-tab-activos" : "users-tab-pendientes"}
        className="mt-3"
      >
        {tab === "usuarios" ? (
          filteredApproved.length === 0 ? (
            <div className="card">
              {filtering ? (
                <EmptyState
                  title="Ningún usuario coincide"
                  description="Probá con otro nombre o email, o cambiá el rol elegido."
                  action={clearFiltersButton}
                />
              ) : (
                <EmptyState
                  title="No hay usuarios activos"
                  description="Las cuentas aparecen acá cuando aprobás una solicitud de registro."
                />
              )}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table stack-sm sm:table-fixed">
                <thead>
                  <tr>
                    <th scope="col" className="sm:w-[38%]">Usuario</th>
                    <th scope="col">Rol</th>
                    <th scope="col" className="sm:w-[26%]">Áreas</th>
                    <th scope="col" className="max-md:hidden md:w-28">Alta</th>
                    <th scope="col" className="sm:w-24">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApproved.map((u) => (
                    <UserRoleRow
                      key={u.id}
                      user={u}
                      roles={roles}
                      areas={areas}
                      isSelf={u.id === currentUserId}
                      onEdit={() => setEditingId(u.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredPending.length === 0 ? (
          <div className="card">
            {filtering ? (
              <EmptyState
                title="Ninguna solicitud coincide"
                description="Probá con otro nombre o email."
                action={clearFiltersButton}
              />
            ) : (
              <EmptyState
                title="No hay solicitudes pendientes"
                description="Cuando alguien se registre, vas a poder aprobar o rechazar su acceso desde acá."
              />
            )}
          </div>
        ) : (
          <ul className="max-w-3xl space-y-3">
            {filteredPending.map((u) => (
              <PendingUserRow
                key={u.id}
                userId={u.id}
                email={u.email}
                displayName={u.displayName}
                phone={u.phone}
                createdAt={new Date(u.createdAt)}
                roles={roles}
                areas={areas}
                onApproved={markApproved}
                onOptimisticHide={hideUser}
                onOptimisticUnhide={unhideUser}
              />
            ))}
          </ul>
        )}
      </div>

      {editingUser ? (
        <UserEditPanel
          key={editingUser.id}
          user={editingUser}
          roles={roles}
          areas={areas}
          isSelf={editingUser.id === currentUserId}
          onClose={() => setEditingId(null)}
          onDeleted={hideUser}
        />
      ) : null}
    </>
  );
}
