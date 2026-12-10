"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { ActionState } from "@/app/actions/auth";
import { PendingLabel } from "@/components/button-spinner";
import { PasswordInput } from "@/components/password-input";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/password-rules";

export function ResetForm({
  action,
  token,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  token: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <>
      <h1 className="text-lg font-semibold text-[var(--foreground)]">Elegí una contraseña nueva</h1>
      <p className="mt-0.5 text-[13px] text-[var(--muted)]">
        Al guardarla se cierran todas las sesiones abiertas de tu cuenta.
      </p>
      <form action={formAction} className="mt-4 flex flex-col gap-3">
        <input type="hidden" name="token" value={token} />
        {state.error ? (
          <div role="alert" className="banner banner-danger">
            <p className="min-w-0">
              {state.error}{" "}
              {state.expired ? (
                <Link href="/recuperar" className="font-medium underline underline-offset-2">
                  Pedir otro enlace
                </Link>
              ) : null}
            </p>
          </div>
        ) : null}
        <PasswordInput
          name="password"
          label={`Contraseña nueva (mínimo ${PASSWORD_MIN_LENGTH} caracteres)`}
          required
          minLength={PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
          autoFocus
        />
        <button type="submit" disabled={pending} className="btn btn-primary mt-1 w-full">
          <PendingLabel pending={pending} idle="Guardar contraseña" busyLabel="Guardando…" variant="primary" />
        </button>
      </form>
    </>
  );
}
