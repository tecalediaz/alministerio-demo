"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { updateUserRoleFormAction } from "@/app/actions/users";
import { displayNameForAppRole } from "@/lib/auth/permissions-catalog";
import { DeleteUserAccountButton } from "./delete-user-account-button";
import { UserAccountDetails } from "./user-account-details";
import type { AppRoleOptionDTO } from "./users-admin-view";
import { UserAccessFields } from "./user-access-fields";
import type { AreaMembership } from "@/lib/auth/area-access";
import type { AreaOption } from "@/lib/areas/catalog";

function SavingIndicator() {
  return (
    <span className="inline-flex min-h-11 items-center gap-2 text-sm text-[var(--muted)] sm:min-h-0">
      <span
        className="size-4 shrink-0 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin"
        aria-hidden
      />
      Guardando…
    </span>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
      className={`size-4 shrink-0 text-[var(--muted)] transition-transform duration-300 ${open ? "rotate-180" : ""}`}
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

type Props = {
  userId: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  createdAt: Date;
  appRole: string;
  roles: AppRoleOptionDTO[];
  areas: readonly AreaOption[];
  areaMemberships: AreaMembership[];
  currentUserId?: string;
  expanded: boolean;
  onToggle: () => void;
  onOptimisticHide?: (userId: string) => void;
};

export function UserRoleRow({
  userId,
  email,
  displayName,
  phone,
  createdAt,
  appRole: appRoleFromServer,
  roles,
  areas,
  areaMemberships,
  currentUserId,
  expanded,
  onToggle,
  onOptimisticHide,
}: Props) {
  const router = useRouter();
  const [savedAppRole, setSavedAppRole] = useState(appRoleFromServer);
  const [selectValue, setSelectValue] = useState(appRoleFromServer);
  const [isPending, startTransition] = useTransition();
  const [memberships, setMemberships] = useState(areaMemberships);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSavedAppRole(appRoleFromServer);
    setSelectValue(appRoleFromServer);
    setMemberships(areaMemberships);
  }, [appRoleFromServer, areaMemberships]);

  const isSelf = Boolean(currentUserId && currentUserId === userId);
  const signature = (items: AreaMembership[]) => JSON.stringify([...items].sort((a, b) => a.areaSlug.localeCompare(b.areaSlug)));
  const dirty = selectValue !== savedAppRole || signature(memberships) !== signature(areaMemberships);
  const showAction = dirty || isPending;
  const panelId = `user-active-panel-${userId}`;

  const roleLabel =
    roles.find((r) => r.slug === selectValue)?.name ??
    displayNameForAppRole(selectValue);

  return (
    <li className="overflow-hidden">
      <div className="flex items-center">
        <DeleteUserAccountButton
          userId={userId}
          email={email}
          currentUserId={currentUserId}
          onOptimisticHide={onOptimisticHide}
        />
        <button
          type="button"
          className={`flex min-w-0 flex-1 items-center justify-between gap-3 py-3 pr-4 text-left sm:pr-5 ${
            isSelf ? "pl-4 sm:pl-5" : "pl-2"
          } ${expanded ? "border-b border-[var(--border)]/50" : ""}`}
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => {
            onToggle();
          }}
        >
          <span className="min-w-0 truncate text-sm font-semibold text-[var(--foreground)] sm:text-[15px]">
            {email}
          </span>
          <span className="flex min-w-0 shrink-0 items-center gap-2">
            <span className="max-w-[9rem] truncate text-xs text-[var(--muted)] sm:max-w-[14rem] sm:text-sm">
              {roleLabel}
            </span>
            <ChevronIcon open={expanded} />
          </span>
        </button>
      </div>

      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${
          expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="min-h-0 overflow-hidden" inert={!expanded}>
          <div
            id={panelId}
            className="px-4 pb-4 pt-4 sm:px-5 lg:px-6"
            role="region"
            aria-label={`Datos de ${email}`}
          >
            <div className="lg:flex lg:items-start lg:gap-10">
              <div className="min-w-0 flex-1">
                <UserAccountDetails
                  email={email}
                  displayName={displayName}
                  phone={phone}
                  createdAt={createdAt}
                  hideEmailHeading
                />
              </div>

              <div className="mt-5 border-t border-[var(--border)] pt-5 lg:mt-0 lg:w-[min(100%,24rem)] lg:shrink-0 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Perfil y áreas
                </p>
                <form
                  className="mt-2 flex min-w-0 flex-col gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    setError(null);
                    startTransition(async () => {
                      try {
                        const res = await updateUserRoleFormAction(new FormData(form));
                        if (res && "error" in res && res.error) {
                          setError(res.error);
                          return;
                        }
                        setSaved(true);
                        setSavedAppRole(selectValue);
                        router.refresh();
                      } catch { setError("No se pudo guardar el acceso. Intentá de nuevo."); }
                    });
                  }}
                >
                  <input type="hidden" name="userId" value={userId} />
                  <UserAccessFields areas={areas} role={selectValue} onRoleChange={setSelectValue} memberships={memberships} onMembershipsChange={setMemberships} roles={roles} disabled={isPending} />
                  {error ? <p role="alert" className="text-sm text-[var(--destructive)]">{error}</p> : null}
                  {saved && !dirty && <p role="status" className="text-sm text-[var(--muted)]">Acceso guardado. El usuario debe volver a iniciar sesión para actualizar sus permisos.</p>}
                  {showAction ? (
                    isPending ? (
                      <SavingIndicator />
                    ) : (
                      <button
                        type="submit"
                        disabled={selectValue === "area" && !memberships.length}
                        className="h-10 w-full rounded-full bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-fg)] transition hover:opacity-90"
                      >
                        Guardar acceso
                      </button>
                    )
                  ) : null}
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}
