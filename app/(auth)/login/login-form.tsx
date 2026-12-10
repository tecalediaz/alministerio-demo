"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useState } from "react";
import type { ActionState } from "@/app/actions/auth";
import { PendingLabel } from "@/components/button-spinner";
import { PasswordInput } from "@/components/password-input";
import { Field } from "@/components/ui/field";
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
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={nextPath ?? ""} />
      {state.pendingDuplicate ? (
        <PendingDuplicateNotice />
      ) : state.error ? (
        <p role="alert" className="banner banner-danger">
          {state.error}
        </p>
      ) : null}
      <Field label="Email" htmlFor={emailId}>
        <input
          id={emailId}
          name="email"
          type="email"
          required
          autoComplete="email"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input"
        />
      </Field>
      <div key={passwordMountKey}>
        <PasswordInput
          name="password"
          label="Contraseña"
          required
          autoComplete="current-password"
        />
        <p className="mt-1 text-right text-[13px]">
          <Link
            href="/recuperar"
            className="rounded-sm text-[var(--accent-text)] underline-offset-2 hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </p>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary mt-1 w-full">
        <PendingLabel pending={pending} idle="Entrar" busyLabel="Entrando…" variant="primary" />
      </button>
    </form>
  );
}
