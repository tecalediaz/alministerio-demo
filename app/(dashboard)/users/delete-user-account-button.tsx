"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteUserAccountAction } from "@/app/actions/users";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";

type Props = {
  userId: string;
  email: string;
  /** No mostrar si es la sesión actual (el servidor también lo bloquea). */
  currentUserId?: string;
  onOptimisticHide?: (userId: string) => void;
};

function TrashIcon() {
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
      <path d="M3 6h18M8 6V4h8v2M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

export function DeleteUserAccountButton({
  userId,
  email,
  currentUserId,
  onOptimisticHide,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (currentUserId && userId === currentUserId) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setErr(null);
          setOpen(true);
        }}
        aria-label={`Eliminar cuenta ${email}`}
        className="ml-1 inline-flex size-10 shrink-0 items-center justify-center rounded-md text-red-600/80 transition hover:bg-red-500/10 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
      >
        <TrashIcon />
      </button>

      <ConfirmDeleteDialog
        open={open}
        onClose={() => {
          if (!pending) setOpen(false);
        }}
        onConfirm={() => {
          setErr(null);
          const fd = new FormData();
          fd.set("userId", userId);
          startTransition(async () => {
            const res = await deleteUserAccountAction(fd);
            if (res.error) {
              setErr(res.error);
              return;
            }
            setOpen(false);
            onOptimisticHide?.(userId);
            startTransition(() => {
              router.refresh();
            });
          });
        }}
        title="Eliminar cuenta"
        description={
          <>
            Vas a borrar por completo la cuenta{" "}
            <strong className="text-[var(--foreground)]">{email}</strong> y sus
            datos vinculados. No se puede deshacer.
          </>
        }
        confirmButtonText="Eliminar"
        pendingButtonText="Eliminando…"
        pending={pending}
        error={err}
      />
    </>
  );
}
