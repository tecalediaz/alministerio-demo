"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import type { SettingsActionState } from "@/app/actions/settings";
import { updateDisplayNameAction } from "@/app/actions/settings";
import { PendingLabel } from "@/components/button-spinner";
import { formatDisplayNameInput } from "@/lib/display-name";
import {
  btnPrimary,
  inputClass,
  labelClass,
  sectionTitleClass,
} from "@/lib/ui/styles";

function FormMessage({ state }: { state: SettingsActionState }) {
  if (state.error) {
    return (
      <p className="rounded-md bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)]">
        {state.error}
      </p>
    );
  }
  if (state.ok && state.message) {
    return (
      <p className="rounded-md bg-[var(--success)]/12 px-3 py-2 text-sm text-[var(--success)]">
        {state.message}
      </p>
    );
  }
  return null;
}

export function DisplayNameForm({
  initialDisplayName,
}: {
  initialDisplayName: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    updateDisplayNameAction,
    {} as SettingsActionState,
  );
  const [displayName, setDisplayName] = useState(() =>
    formatDisplayNameInput(initialDisplayName),
  );
  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);
  useEffect(() => {
    setDisplayName(formatDisplayNameInput(initialDisplayName));
  }, [initialDisplayName]);
  return (
    <form action={action} className="space-y-3">
      <FormMessage state={state} />
      <div>
        <label htmlFor="settings-display-name" className={labelClass}>
          Nombre visible
        </label>
        <div className="mt-1.5 flex max-w-md flex-col gap-2 sm:flex-row sm:items-center">
          <input
            id="settings-display-name"
            name="displayName"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(formatDisplayNameInput(e.target.value))}
            className={`min-w-0 flex-1 ${inputClass}`}
          />
          <button
            type="submit"
            disabled={pending}
            className={btnPrimary}
          >
            <PendingLabel pending={pending} idle="Guardar" busyLabel="Guardando…" variant="primary" />
          </button>
        </div>
      </div>
    </form>
  );
}

export function EmailReadonly({ email }: { email: string }) {
  return (
    <div>
      <label className={labelClass}>
        Correo electrónico
      </label>
      <p className="mt-1 text-sm text-[var(--foreground)]">{email}</p>
    </div>
  );
}

export function PhoneReadonly({ display }: { display: string }) {
  return (
    <div>
      <label className={labelClass}>
        Celular
      </label>
      <p className="mt-1 text-sm text-[var(--foreground)]">{display}</p>
    </div>
  );
}

export function SettingsPanel({
  email,
  displayName,
  phoneDisplay,
}: {
  email: string;
  displayName: string;
  phoneDisplay: string;
}) {
  return (
    <section className="min-w-0 px-5 py-6 sm:px-6">
      <h3 className={sectionTitleClass}>Perfil</h3>
      <div className="mt-5 flex min-w-0 flex-col gap-5">
        <DisplayNameForm initialDisplayName={displayName} />
        <EmailReadonly email={email} />
        <PhoneReadonly display={phoneDisplay} />
      </div>
    </section>
  );
}
