"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { deleteUserAccountAction } from "@/app/actions/users";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";

type Props = {
  open: boolean;
  onClose: () => void;
  userId: string;
  email: string;
  /** Se llama cuando la cuenta ya se borró: oculta la fila sin esperar la recarga. */
  onDeleted?: (userId: string) => void;
};

/** Confirmación para borrar una cuenta. El botón que la abre vive en el panel de edición. */
export function DeleteUserAccountDialog({ open, onClose, userId, email, onDeleted }: Props) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (open) setErr(null);
  }, [open]);

  return (
    <ConfirmDeleteDialog
      open={open}
      onClose={() => {
        if (!pending) onClose();
      }}
      onConfirm={() => {
        setErr(null);
        const fd = new FormData();
        fd.set("userId", userId);
        startTransition(async () => {
          try {
            const res = await deleteUserAccountAction(fd);
            if (res.error) {
              setErr(res.error);
              return;
            }
            onDeleted?.(userId);
            startTransition(() => {
              router.refresh();
            });
          } catch {
            setErr("No se pudo eliminar la cuenta. Probá de nuevo.");
          }
        });
      }}
      title="Eliminar cuenta"
      description={
        <>
          Vas a borrar por completo la cuenta{" "}
          <strong className="text-[var(--foreground)]">{email}</strong> y sus datos vinculados. No se
          puede deshacer.
        </>
      }
      confirmButtonText="Eliminar"
      pendingButtonText="Eliminando…"
      pending={pending}
      error={err}
    />
  );
}
