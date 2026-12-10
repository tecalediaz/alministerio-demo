"use client";

import { useId } from "react";
import { Select } from "@/components/select";
import type { AreaMembership } from "@/lib/auth/area-access";
import type { AreaOption } from "@/lib/areas/catalog";
import type { AppRoleOptionDTO } from "./users-admin-view";

/** Motivo por el que el acceso todavía no se puede guardar o aprobar; `null` si está completo. */
export function accessFieldsIssue(role: string, memberships: AreaMembership[]): string | null {
  if (!role) return "Elegí un perfil.";
  if (role === "area" && memberships.length === 0) {
    return "El perfil Responsable de área necesita al menos un área.";
  }
  return null;
}

export function UserAccessFields({
  areas,
  role,
  onRoleChange,
  memberships,
  onMembershipsChange,
  roles,
  disabled,
}: {
  areas: readonly AreaOption[];
  role: string;
  onRoleChange: (role: string) => void;
  memberships: AreaMembership[];
  onMembershipsChange: (memberships: AreaMembership[]) => void;
  roles: AppRoleOptionDTO[];
  disabled: boolean;
}) {
  const roleId = useId();
  const areasHelpId = useId();
  const missingArea = role === "area" && memberships.length === 0;

  return (
    <div className="space-y-4">
      <div className="min-w-0">
        <label htmlFor={roleId} className="field-label">
          Perfil
        </label>
        <Select
          id={roleId}
          name="appRole"
          value={role}
          onChange={onRoleChange}
          disabled={disabled}
          required
          placeholder="Elegí un perfil"
          className="w-full min-w-0"
          options={roles.map((option) => ({ value: option.slug, label: option.name }))}
        />
      </div>

      <fieldset disabled={disabled} aria-describedby={areasHelpId} className="min-w-0">
        <legend className="field-label">
          Áreas asignadas
          {memberships.length > 0 ? (
            <span className="font-normal text-[var(--muted)]"> ({memberships.length})</span>
          ) : null}
        </legend>
        {areas.length === 0 ? (
          <p className="text-[13px] text-[var(--muted)]">Todavía no hay áreas cargadas.</p>
        ) : (
          <div className="grid max-h-64 gap-x-4 overflow-y-auto rounded-md border border-[var(--border)] px-2.5 py-1.5 sm:grid-cols-2">
            {areas.map((area) => {
              const membership = memberships.find((item) => item.areaSlug === area.slug);
              return (
                <div key={area.slug} className="min-w-0 py-1">
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="areaSlugs"
                      value={area.slug}
                      checked={Boolean(membership)}
                      className="mt-[3px] shrink-0 accent-[var(--accent)]"
                      onChange={(event) =>
                        onMembershipsChange(
                          event.target.checked
                            ? [...memberships, { areaSlug: area.slug, canManageTramites: false, canManageContent: false }]
                            : memberships.filter((item) => item.areaSlug !== area.slug),
                        )
                      }
                    />
                    <span className="min-w-0 break-words">{area.name}</span>
                  </label>
                  {membership && role === "area" ? (
                    <label className="ml-6 mt-1 flex items-start gap-2 text-[13px] text-[var(--muted)]">
                      <input
                        type="checkbox"
                        name="contentAreaSlugs"
                        value={area.slug}
                        checked={membership.canManageContent === true}
                        className="mt-[3px] shrink-0 accent-[var(--accent)]"
                        onChange={(event) =>
                          onMembershipsChange(
                            memberships.map((item) =>
                              item.areaSlug === area.slug
                                ? { ...item, canManageContent: event.target.checked, canManageTramites: event.target.checked }
                                : item,
                            ),
                          )
                        }
                      />
                      Gestionar contenido del área
                    </label>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
        {missingArea ? (
          <p id={areasHelpId} role="alert" className="field-error">
            El perfil Responsable de área necesita al menos un área.
          </p>
        ) : (
          <p id={areasHelpId} className="field-help">
            {role === "area"
              ? "Marcá “Gestionar contenido del área” para que también edite su contenido y sus trámites."
              : "Puede consultar las solicitudes de las áreas marcadas."}
          </p>
        )}
      </fieldset>
    </div>
  );
}
