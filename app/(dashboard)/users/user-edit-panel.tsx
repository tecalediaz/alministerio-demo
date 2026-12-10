"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { updateUserRoleFormAction } from "@/app/actions/users";
import { PendingLabel } from "@/components/button-spinner";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import type { AreaMembership } from "@/lib/auth/area-access";
import type { AreaOption } from "@/lib/areas/catalog";
import { DeleteUserAccountDialog } from "./delete-user-account-button";
import { UserAccountDetails } from "./user-account-details";
import { accessFieldsIssue, UserAccessFields } from "./user-access-fields";
import type { AppRoleOptionDTO, UsersPageUserDTO } from "./users-admin-view";

function signature(items: AreaMembership[]): string {
  return JSON.stringify([...items].sort((a, b) => a.areaSlug.localeCompare(b.areaSlug)));
}

/** Panel lateral para ver la cuenta, cambiar perfil y áreas, y eliminarla. */
export function UserEditPanel({
  user,
  roles,
  areas,
  isSelf,
  onClose,
  onDeleted,
}: {
  user: UsersPageUserDTO;
  roles: AppRoleOptionDTO[];
  areas: readonly AreaOption[];
  isSelf: boolean;
  onClose: () => void;
  onDeleted: (userId: string) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const formId = useId();
  const [role, setRole] = useState(user.appRole);
  const [memberships, setMemberships] = useState<AreaMembership[]>(user.areaMemberships);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPending, startTransition] = useTransition();

  const dirty = role !== user.appRole || signature(memberships) !== signature(user.areaMemberships);
  const issue = accessFieldsIssue(role, memberships);
  const canSave = dirty && !issue && !isPending;

  return (
    <>
      <Dialog
        /* Mientras se confirma el borrado el panel se oculta: dos diálogos a la vez se pelean el foco. */
        open={!confirmDelete}
        onClose={onClose}
        variant="panel"
        busy={isPending}
        title={user.displayName?.trim() || "Editar usuario"}
        description={isSelf ? `${user.email} (vos)` : user.email}
        footer={
          <>
            {!isPending && !canSave ? (
              <p className="mr-auto text-[13px] text-[var(--muted)] max-sm:w-full">
                {dirty ? "Falta completar el acceso." : "No hay cambios para guardar."}
              </p>
            ) : null}
            <button type="button" className="btn btn-secondary" disabled={isPending} onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" form={formId} className="btn btn-primary" disabled={!canSave}>
              <PendingLabel pending={isPending} idle="Guardar acceso" busyLabel="Guardando…" variant="primary" />
            </button>
          </>
        }
      >
        <div className="space-y-6">
          <section aria-label="Datos de la cuenta">
            <h3 className="section-title mb-1.5">Datos de la cuenta</h3>
            <UserAccountDetails
              email={user.email}
              displayName={user.displayName}
              phone={user.phone}
              createdAt={new Date(user.createdAt)}
            />
          </section>

          <section aria-label="Perfil y áreas">
            <h3 className="section-title mb-2">Perfil y áreas</h3>
            <form
              id={formId}
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!canSave) return;
                const data = new FormData(event.currentTarget);
                setError(null);
                startTransition(async () => {
                  try {
                    const res = await updateUserRoleFormAction(data);
                    if (res && "error" in res && res.error) {
                      setError(res.error);
                      return;
                    }
                    toast.success("Acceso guardado. El usuario tiene que volver a iniciar sesión.");
                    router.refresh();
                    onClose();
                  } catch {
                    setError("No se pudo guardar el acceso. Probá de nuevo.");
                  }
                });
              }}
            >
              <input type="hidden" name="userId" value={user.id} />
              {error ? (
                <p role="alert" className="banner banner-danger">
                  {error}
                </p>
              ) : null}
              <UserAccessFields
                areas={areas}
                role={role}
                onRoleChange={setRole}
                memberships={memberships}
                onMembershipsChange={setMemberships}
                roles={roles}
                disabled={isPending}
              />
              <p className="text-[13px] text-[var(--muted)]">
                Los cambios se aplican cuando el usuario vuelve a iniciar sesión.
              </p>
            </form>
          </section>

          {!isSelf ? (
            <section aria-label="Eliminar cuenta" className="border-t border-[var(--border-soft)] pt-4">
              <h3 className="section-title">Eliminar cuenta</h3>
              <p className="mt-1 text-[13px] text-[var(--muted)]">
                Borra la cuenta y sus datos vinculados. La persona deja de poder entrar al panel. No se puede
                deshacer.
              </p>
              <button
                type="button"
                className="btn btn-danger-quiet mt-3"
                disabled={isPending}
                onClick={() => setConfirmDelete(true)}
              >
                Eliminar cuenta
              </button>
            </section>
          ) : null}
        </div>
      </Dialog>

      <DeleteUserAccountDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        userId={user.id}
        email={user.email}
        onDeleted={onDeleted}
      />
    </>
  );
}
