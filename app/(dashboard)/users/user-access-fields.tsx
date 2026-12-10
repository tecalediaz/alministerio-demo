"use client";

import { Select } from "@/components/select";
import type { AreaMembership } from "@/lib/auth/area-access";
import type { AreaOption } from "@/lib/areas/catalog";
import type { AppRoleOptionDTO } from "./users-admin-view";

export function UserAccessFields({ areas, role, onRoleChange, memberships, onMembershipsChange, roles, disabled }: {
  areas: readonly AreaOption[];
  role: string;
  onRoleChange: (role: string) => void;
  memberships: AreaMembership[];
  onMembershipsChange: (memberships: AreaMembership[]) => void;
  roles: AppRoleOptionDTO[];
  disabled: boolean;
}) {
  return (
    <>
      <Select name="appRole" value={role} onChange={onRoleChange} disabled={disabled} required
        aria-label="Perfil de acceso" placeholder="Elegí un perfil" className="w-full min-w-0"
        options={roles.map((option) => ({ value: option.slug, label: option.name }))} />
      <fieldset disabled={disabled} className="space-y-3">
        <legend className="text-sm font-medium">Áreas {role === "area" ? "(al menos una)" : "para consultar solicitudes"}</legend>
        {areas.map((area) => {
          const membership = memberships.find((item) => item.areaSlug === area.slug);
          return (
            <div key={area.slug} className="space-y-1.5">
              <label className="flex min-h-8 items-start gap-2 text-sm">
                <input type="checkbox" name="areaSlugs" value={area.slug} checked={Boolean(membership)} className="mt-1 shrink-0 accent-[var(--accent)]"
                  onChange={(event) => onMembershipsChange(event.target.checked ? [...memberships, { areaSlug: area.slug, canManageTramites: false, canManageContent: false }] : memberships.filter((item) => item.areaSlug !== area.slug))} />
                <span>{area.name}</span>
              </label>
              {membership && role === "area" ? (
                <div>
                <label className="ml-6 flex min-h-8 items-center gap-2 text-xs text-[var(--muted)]">
                  <input type="checkbox" name="contentAreaSlugs" value={area.slug} checked={membership.canManageContent === true} className="accent-[var(--accent)]"
                    onChange={event => onMembershipsChange(memberships.map(item => item.areaSlug === area.slug ? {...item,canManageContent:event.target.checked,canManageTramites:event.target.checked} : item))} />
                  Gestionar contenido del área
                </label></div>
              ) : null}
            </div>
          );
        })}
      </fieldset>
    </>
  );
}
