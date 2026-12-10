"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  unlockAccountsAction,
  type AccountsGateState,
} from "@/app/actions/accounts-gate";
import { PendingLabel } from "@/components/button-spinner";
import { PasswordInput } from "@/components/password-input";

export function AccountsGateForm({ nextPath, demoCode }: { nextPath: string; demoCode?: string }) {
  const [state, formAction, pending] = useActionState(
    unlockAccountsAction,
    {} as AccountsGateState,
  );

  return (
    <section className="card p-4 sm:p-5" aria-labelledby="accounts-gate-title">
      <h1 id="accounts-gate-title" className="page-title">
        Código de Cuentas
      </h1>
      <p className="mt-1 text-[13px] text-[var(--muted)]">
        Esta sección guarda credenciales y pide un código adicional para entrar.
      </p>
      {demoCode ? (
        <p className="mt-2 text-[13px] text-[var(--foreground)]">
          En la demo el código es <strong>{demoCode}</strong>.
        </p>
      ) : null}
      <form action={formAction} className="mt-4">
        <input type="hidden" name="next" value={nextPath} />
        <PasswordInput name="code" label="Código" required autoComplete="off" autoFocus />
        {state.error ? (
          <p role="alert" className="field-error">
            {state.error}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="btn btn-ghost">
            Volver al inicio
          </Link>
          <button type="submit" disabled={pending} className="btn btn-primary">
            <PendingLabel pending={pending} idle="Entrar" busyLabel="Entrando…" variant="primary" />
          </button>
        </div>
      </form>
    </section>
  );
}
