"use client";

import { displayNameForAppRole } from "@/lib/auth/permissions-catalog";
import type { AreaOption } from "@/lib/areas/catalog";
import { formatUserDate } from "./user-account-details";
import type { AppRoleOptionDTO, UsersPageUserDTO } from "./users-admin-view";

/** Hasta dos nombres de área; el resto se resume ("y 3 más"). */
function summarizeAreas(user: UsersPageUserDTO, areas: readonly AreaOption[]): { short: string; full: string } {
  const names = user.areaMemberships
    .map((membership) => areas.find((area) => area.slug === membership.areaSlug)?.name ?? membership.areaSlug)
    .sort((a, b) => a.localeCompare(b));
  if (names.length === 0) return { short: "—", full: "" };
  const rest = names.length - 2;
  const short = rest > 0 ? `${names.slice(0, 2).join(", ")} y ${rest} más` : names.join(", ");
  return { short, full: names.join(", ") };
}

/** Fila de la tabla de usuarios activos. En celular queda nombre/email y rol a la izquierda, "Editar" a la derecha. */
export function UserRoleRow({
  user,
  roles,
  areas,
  isSelf,
  onEdit,
}: {
  user: UsersPageUserDTO;
  roles: AppRoleOptionDTO[];
  areas: readonly AreaOption[];
  isSelf: boolean;
  onEdit: () => void;
}) {
  const name = user.displayName?.trim() || "";
  const roleLabel = roles.find((role) => role.slug === user.appRole)?.name ?? displayNameForAppRole(user.appRole);
  const areaSummary = summarizeAreas(user, areas);

  return (
    <tr className="max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-3">
      <td className="max-w-0 sm:w-[38%] max-sm:col-start-1 max-sm:max-w-none">
        <p className="truncate font-medium text-[var(--foreground)]">
          {name || user.email}
          {isSelf ? <span className="font-normal text-[var(--muted)]"> (vos)</span> : null}
        </p>
        {name ? <p className="truncate text-[13px] text-[var(--muted)]">{user.email}</p> : null}
      </td>
      <td className="max-sm:col-start-1 max-sm:pt-1">
        <span className="badge">{roleLabel}</span>
      </td>
      <td className="max-w-0 text-[13px] text-[var(--muted)] sm:w-[26%] max-sm:hidden" title={areaSummary.full || undefined}>
        <span className="block truncate">{areaSummary.short}</span>
      </td>
      <td className="whitespace-nowrap text-[13px] tabular-nums text-[var(--muted)] max-md:hidden">
        {formatUserDate(new Date(user.createdAt))}
      </td>
      <td className="cell-actions max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1 max-sm:mt-0">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-label={`Editar ${user.email}`}
          onClick={onEdit}
        >
          Editar
        </button>
      </td>
    </tr>
  );
}
