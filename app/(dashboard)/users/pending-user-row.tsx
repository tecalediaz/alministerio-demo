"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  approveUserRegistrationAction,
  rejectUserRegistrationAction,
} from "@/app/actions/users";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { PendingLabel } from "@/components/button-spinner";
import { ShortLabel } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { formatUserDateTime, formatUserPhone } from "./user-account-details";
import { accessFieldsIssue, UserAccessFields } from "./user-access-fields";
import type { AppRoleOptionDTO } from "./users-admin-view";
import type { AreaMembership } from "@/lib/auth/area-access";
import type { AreaOption } from "@/lib/areas/catalog";

type Props = {
  userId: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  createdAt: Date;
  roles: AppRoleOptionDTO[];
  areas: readonly AreaOption[];
  /** La solicitud se aprobó: sale de Pendientes y pasa a Activos al recargar. */
  onApproved?: (userId: string) => void;
  /** La solicitud se rechazó: la cuenta se borra. */
  onOptimisticHide?: (userId: string) => void;
  onOptimisticUnhide?: (userId: string) => void;
};

/** Tarjeta de una solicitud de registro: datos, acceso a otorgar y las dos decisiones. */
export function PendingUserRow({
  userId,
  email,
  displayName,
  phone,
  createdAt,
  roles,
  areas,
  onApproved,
  onOptimisticHide,
  onOptimisticUnhide,
}: Props) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [role, setRole] = useState("");
  const [memberships, setMemberships] = useState<AreaMembership[]>([]);

  const name = displayName?.trim() || "";
  const phoneText = formatUserPhone(phone);
  const issue = accessFieldsIssue(role, memberships);

  const run = (kind: "approve" | "reject") => {
    setError(null);
    setBusy(kind);
    const fd = new FormData();
    fd.set("userId", userId);
    fd.set("appRole", role);
    for (const membership of memberships) {
      fd.append("areaSlugs", membership.areaSlug);
      if (role === "area" && membership.canManageContent) fd.append("contentAreaSlugs", membership.areaSlug);
    }
    startTransition(async () => {
      try {
        const res =
          kind === "approve"
            ? await approveUserRegistrationAction(fd)
            : await rejectUserRegistrationAction(fd);
        if (res.error) {
          onOptimisticUnhide?.(userId);
          setError(res.error);
          setBusy(null);
          return;
        }
        setRejectOpen(false);
        setBusy(null);
        if (kind === "reject") {
          onOptimisticHide?.(userId);
          toast.success("Solicitud rechazada.");
        } else {
          onApproved?.(userId);
          if ("emailed" in res && res.emailed === false) {
            toast.info("Acceso aprobado. No se pudo avisar por correo: avisale vos.");
          } else {
            toast.success("Acceso aprobado. Le avisamos por correo.");
          }
        }
        startTransition(() => {
          router.refresh();
        });
      } catch {
        onOptimisticUnhide?.(userId);
        setError("No se pudo completar. Probá de nuevo.");
        setBusy(null);
      }
    });
  };

  return (
    <li className="card">
      <div className="card-head max-sm:flex-col max-sm:items-start max-sm:gap-1">
        <div className="min-w-0 max-sm:w-full">
          <p className="truncate text-sm font-semibold text-[var(--foreground)]">{name || email}</p>
          <p className="flex flex-wrap gap-x-3 text-[13px] text-[var(--muted)]">
            {name ? <span className="min-w-0 break-all">{email}</span> : null}
            <span className="tabular-nums">{phoneText || "Sin celular"}</span>
          </p>
        </div>
        <p className="shrink-0 text-xs tabular-nums text-[var(--muted)]">
          Solicitó el {formatUserDateTime(createdAt)}
        </p>
      </div>

      <div className="card-body space-y-3">
        {error && !rejectOpen ? (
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

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-soft)] pt-3">
          {issue && !isPending ? (
            <p className="mr-auto text-[13px] text-[var(--muted)] max-sm:w-full">
              {role ? "Para aprobar, elegí al menos un área." : "Para aprobar, elegí un perfil."}
            </p>
          ) : null}
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setError(null);
              setRejectOpen(true);
            }}
            aria-label={`Rechazar solicitud de ${email}`}
            className="btn btn-danger-quiet max-sm:flex-1"
          >
            Rechazar
          </button>
          <button
            type="button"
            disabled={isPending || Boolean(issue)}
            onClick={() => run("approve")}
            aria-label={`Aprobar acceso de ${email}`}
            className="btn btn-primary max-sm:flex-1"
          >
            <PendingLabel
              pending={busy === "approve"}
              idle={<ShortLabel long="Aprobar acceso" short="Aprobar" />}
              busyLabel="Aprobando…"
              variant="primary"
            />
          </button>
        </div>
      </div>

      <ConfirmDeleteDialog
        open={rejectOpen}
        onClose={() => {
          if (!isPending) setRejectOpen(false);
        }}
        onConfirm={() => run("reject")}
        title="Rechazar solicitud"
        description={
          <>
            Vas a borrar la solicitud de{" "}
            <strong className="text-[var(--foreground)]">{email}</strong>. La persona podrá volver a
            registrarse después.
          </>
        }
        confirmButtonText="Rechazar"
        pendingButtonText="Rechazando…"
        pending={busy === "reject"}
        error={error}
      />
    </li>
  );
}
