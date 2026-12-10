"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useState } from "react";
import type { SettingsActionState } from "@/app/actions/settings";
import { updateDisplayNameAction } from "@/app/actions/settings";
import { PendingLabel } from "@/components/button-spinner";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { formatDisplayNameInput } from "@/lib/display-name";
import { SignOutEverywhereSection } from "@/components/sign-out-everywhere";

/** Diálogo de configuración: nombre visible editable y datos de la cuenta de solo lectura. */
export function SettingsDialogContent({
  email,
  displayName: initialDisplayName,
  phoneDisplay,
  onClose,
}: {
  email: string;
  displayName: string;
  phoneDisplay: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const formId = useId();
  const inputId = useId();
  const [state, action, pending] = useActionState(
    updateDisplayNameAction,
    {} as SettingsActionState,
  );
  const [displayName, setDisplayName] = useState(() =>
    formatDisplayNameInput(initialDisplayName),
  );

  useEffect(() => {
    if (!state.ok) return;
    toast.success(state.message ?? "Nombre guardado");
    router.refresh();
  }, [state, toast, router]);

  useEffect(() => {
    setDisplayName(formatDisplayNameInput(initialDisplayName));
  }, [initialDisplayName]);

  return (
    <Dialog
      open
      onClose={onClose}
      title="Configuración"
      busy={pending}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={pending} className="btn btn-secondary">
            Cerrar
          </button>
          <button type="submit" form={formId} disabled={pending} className="btn btn-primary">
            <PendingLabel pending={pending} idle="Guardar cambios" busyLabel="Guardando…" variant="primary" />
          </button>
        </>
      }
    >
      <form id={formId} action={action}>
        <Field
          label="Nombre visible"
          htmlFor={inputId}
          help="Así te ven los demás en el panel."
          error={state.error}
        >
          <input
            id={inputId}
            name="displayName"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(formatDisplayNameInput(e.target.value))}
            aria-invalid={state.error ? true : undefined}
            className="input"
          />
        </Field>
      </form>

      <dl className="mt-4 border-t border-[var(--border-soft)] text-sm">
        <div className="grid gap-0.5 border-b border-[var(--border-soft)] py-2.5 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-3">
          <dt className="text-[13px] text-[var(--muted)]">Email</dt>
          <dd className="min-w-0 break-words">{email}</dd>
        </div>
        <div className="grid gap-0.5 border-b border-[var(--border-soft)] py-2.5 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-3">
          <dt className="text-[13px] text-[var(--muted)]">Celular</dt>
          <dd className="min-w-0 break-words">{phoneDisplay}</dd>
        </div>
      </dl>
      <p className="field-help">
        El email y el celular no se pueden cambiar desde acá. Pedile el cambio a un administrador.
      </p>
      <SignOutEverywhereSection />
    </Dialog>
  );
}
