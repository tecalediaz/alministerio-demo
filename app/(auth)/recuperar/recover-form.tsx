"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import type { ActionState } from "@/app/actions/auth";
import { PendingLabel } from "@/components/button-spinner";
import { Field } from "@/components/ui/field";

const linkClass = "rounded-sm font-medium text-[var(--accent-text)] underline-offset-2 hover:underline";

export function RecoverForm({
  action,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const emailId = useId();

  if (state.ok && state.message) {
    return (
      <div role="status">
        <h1 className="text-lg font-semibold text-[var(--foreground)]">Revisá tu correo</h1>
        <p className="mt-0.5 text-[13px] text-[var(--muted)]">{state.message}</p>
        <Link href="/login" className="btn btn-secondary mt-4 w-full">
          Volver a ingresar
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-lg font-semibold text-[var(--foreground)]">Recuperar contraseña</h1>
      <p className="mt-0.5 text-[13px] text-[var(--muted)]">
        Escribí el correo de tu cuenta. Te mandamos un enlace para elegir una contraseña nueva.
      </p>
      <form action={formAction} className="mt-4 flex flex-col gap-3">
        {state.error ? (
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
            defaultValue={state.preservedEmail ?? ""}
            key={state.preservedEmail ?? ""}
            className="input"
          />
        </Field>
        <button type="submit" disabled={pending} className="btn btn-primary mt-1 w-full">
          <PendingLabel pending={pending} idle="Enviar enlace" busyLabel="Enviando…" variant="primary" />
        </button>
      </form>
      <p className="mt-4 text-center text-[13px] text-[var(--muted)]">
        ¿Te acordaste?{" "}
        <Link href="/login" className={linkClass}>
          Iniciar sesión
        </Link>
      </p>
    </>
  );
}
