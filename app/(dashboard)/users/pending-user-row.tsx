"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  approveUserRegistrationAction,
  rejectUserRegistrationAction,
} from "@/app/actions/users";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { PendingLabel } from "@/components/button-spinner";
import { btnPrimary } from "@/lib/ui/styles";
import { UserAccountDetails } from "./user-account-details";
import { UserAccessFields } from "./user-access-fields";
import type { AppRoleOptionDTO } from "./users-admin-view";
import type { AreaMembership } from "@/lib/auth/area-access";
import type { AreaOption } from "@/lib/areas/catalog";

function RejectIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-[1.15rem]"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M15 9l-6 6M9 9l6 6" />
    </svg>
  );
}

type Props = {
  userId: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  createdAt: Date;
  roles: AppRoleOptionDTO[];
  areas: readonly AreaOption[];
  onOptimisticHide?: (userId: string) => void;
  onOptimisticUnhide?: (userId: string) => void;
};

export function PendingUserRow({
  userId,
  email,
  displayName,
  phone,
  createdAt,
  roles,
  areas,
  onOptimisticHide,
  onOptimisticUnhide,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [role, setRole] = useState("");
  const [memberships, setMemberships] = useState<AreaMembership[]>([]);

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
        if (kind === "reject") onOptimisticHide?.(userId);
        setBusy(null);
        startTransition(() => {
          router.refresh();
        });
      } catch {
        onOptimisticUnhide?.(userId);
        setError("No se pudo completar. Intentá de nuevo.");
        setBusy(null);
      }
    });
  };

  return (
    <li className="overflow-hidden">
      <div className="p-4 sm:p-5 lg:flex lg:items-start lg:gap-10 lg:p-6">
        <div className="min-w-0 flex-1">
          <UserAccountDetails
            email={email}
            displayName={displayName}
            phone={phone}
            createdAt={createdAt}
          />
          {error ? (
            <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div className="mt-5 space-y-4 border-t border-[var(--border)] pt-5 lg:mt-0 lg:w-[min(100%,24rem)] lg:shrink-0 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <UserAccessFields areas={areas} role={role} onRoleChange={setRole} memberships={memberships} onMembershipsChange={setMemberships} roles={roles} disabled={isPending} />
          <div className="flex items-center justify-end gap-2">
            <button
            type="button"
            disabled={isPending || !role || (role === "area" && !memberships.length)}
            onClick={() => run("approve")}
            className={`${btnPrimary} min-h-11 min-w-0 flex-1`}
          >
            <PendingLabel
              pending={busy === "approve"}
              idle="Aprobar acceso"
              busyLabel="Aceptando…"
              variant="primary"
            />
            </button>
            <button
            type="button"
            disabled={isPending}
            onClick={() => setRejectOpen(true)}
            aria-label={`Rechazar solicitud de ${email}`}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-red-600/80 transition hover:bg-red-500/10 hover:text-red-700 disabled:opacity-50 dark:text-red-400 dark:hover:text-red-300"
          >
            <RejectIcon />
            </button>
          </div>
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
            <strong className="text-[var(--foreground)]">{email}</strong>. La
            persona podrá volver a registrarse después.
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
