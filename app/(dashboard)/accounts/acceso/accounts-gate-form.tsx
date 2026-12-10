"use client";

import { useActionState, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  unlockAccountsAction,
  type AccountsGateState,
} from "@/app/actions/accounts-gate";
import { ButtonSpinner } from "@/components/button-spinner";
import { btnPrimary } from "@/lib/ui/styles";
import { PasswordInput } from "@/components/password-input";

export function AccountsGateForm({ nextPath, demoCode }: { nextPath: string; demoCode?: string }) {
  const [state, formAction, pending] = useActionState(
    unlockAccountsAction,
    {} as AccountsGateState,
  );
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHost(document.getElementById("dashboard-main"));
  }, []);

  const dialog = (
    <div
      className="absolute inset-0 z-10 flex items-center justify-center p-4 lg:p-8"
      role="presentation"
    >
      <div
        className="liquid-glass-overlay liquid-glass-overlay-contained"
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="accounts-gate-title"
        className="liquid-glass relative z-[1] w-full max-w-[22rem] rounded-2xl p-6"
      >
        <h2
          id="accounts-gate-title"
          className="text-xl font-bold tracking-tight text-[var(--foreground)]"
        >
          Código de Cuentas
        </h2>
        {demoCode ? (
          <p className="mt-2 text-sm text-[var(--muted)]">
            En la demo el código es <strong>{demoCode}</strong>.
          </p>
        ) : null}
        <form action={formAction} className="mt-5 space-y-4">
          <input type="hidden" name="next" value={nextPath} />
          {state.error ? (
            <p className="rounded-md bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)]">
              {state.error}
            </p>
          ) : null}
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <PasswordInput
                name="code"
                label="Código"
                required
                autoComplete="off"
                autoFocus
              />
            </div>
            <button
              type="submit"
              disabled={pending}
              className={`${btnPrimary} min-w-[4.75rem] shrink-0`}
            >
              {pending ? <ButtonSpinner variant="primary" /> : "Entrar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (!host) return dialog;
  return createPortal(dialog, host);
}
