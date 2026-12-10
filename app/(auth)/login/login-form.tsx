"use client";

import { useActionState, useEffect, useId, useState } from "react";
import type { ActionState } from "@/app/actions/auth";
import { PendingLabel } from "@/components/button-spinner";
import { PasswordInput } from "@/components/password-input";
import { btnPrimary, inputClass, labelClass } from "@/lib/ui/styles";
import { PendingDuplicateNotice } from "../pending-duplicate-notice";

export function LoginForm({
  action,
  nextPath,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  nextPath?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [email, setEmail] = useState("");
  const [passwordMountKey, setPasswordMountKey] = useState(0);
  const emailId = useId();

  useEffect(() => {
    if (state.preservedEmail !== undefined) {
      setEmail(state.preservedEmail);
    }
  }, [state.preservedEmail]);

  useEffect(() => {
    if (state.clearPassword) {
      setPasswordMountKey((k) => k + 1);
    }
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={nextPath ?? ""} />
      {state.pendingDuplicate ? (
        <PendingDuplicateNotice />
      ) : state.error ? (
        <p
          role="alert"
          className="rounded-md bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)]"
        >
          {state.error}
        </p>
      ) : null}
      <div>
        <label htmlFor={emailId} className={labelClass}>
          Email
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          required
          autoComplete="email"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`mt-1.5 ${inputClass}`}
        />
      </div>
      <div key={passwordMountKey}>
        <PasswordInput
          name="password"
          label="Contraseña"
          required
          autoComplete="current-password"
        />
      </div>
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
        <PendingLabel pending={pending} idle="Entrar" busyLabel="Entrando…" variant="primary" />
      </button>
    </form>
  );
}
