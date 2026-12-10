"use client";

import { useActionState, useEffect, useState } from "react";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/password-rules";
import Link from "next/link";
import type { ActionState } from "@/app/actions/auth";
import { PendingLabel } from "@/components/button-spinner";
import { PasswordInput } from "@/components/password-input";
import { Field } from "@/components/ui/field";
import { formatDisplayNameInput } from "@/lib/display-name";
import { digitsOnly } from "@/lib/phone-ar";
import { PendingDuplicateNotice } from "../pending-duplicate-notice";
import { preparePwaInstall, RegisterInstallApp } from "./register-install-app";

const titleClass = "text-lg font-semibold text-[var(--foreground)]";
const leadClass = "mt-0.5 text-[13px] text-[var(--muted)]";

export function RegisterForm({
  action,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [displayName, setDisplayName] = useState("");
  const [phoneLocal, setPhoneLocal] = useState("");

  useEffect(() => {
    preparePwaInstall();
  }, []);

  if (state.ok && state.message) {
    return (
      <div role="status">
        <h1 className={titleClass}>Solicitud enviada</h1>
        <p className={`${leadClass} hidden lg:block`}>
          Hay que esperar hasta que un administrador acepte tu solicitud. Cuando
          te acepten, entrá con el mismo correo y contraseña.
        </p>
        <div className="lg:hidden">
          <p className={leadClass}>
            Mientras un administrador acepta tu solicitud, te recomendamos que
            descargues esta app web en tu celular: más velocidad y una
            experiencia más fluida.
          </p>
          <div className="mt-4">
            <RegisterInstallApp />
          </div>
        </div>
        <p className={`${leadClass} mt-3`}>
          Si ya tenías una cuenta con ese correo o celular, no se crea otra: entrá
          con tu contraseña o{" "}
          <Link
            href="/recuperar"
            className="rounded-sm font-medium text-[var(--accent-text)] underline-offset-2 hover:underline"
          >
            recuperala
          </Link>
          .
        </p>
        <Link href="/login" className="btn btn-secondary mt-3 w-full lg:mt-4">
          Ir a ingresar
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className={titleClass}>Solicitar acceso</h1>
      <p className={leadClass}>
        Pedí una cuenta. Un administrador la revisa antes de activarla.
      </p>
      <form action={formAction} className="mt-4 flex flex-col gap-3">
        {state.pendingDuplicate ? (
          <PendingDuplicateNotice />
        ) : state.error ? (
          <p role="alert" className="banner banner-danger">
            {state.error}
          </p>
        ) : null}
        <Field label="Nombre visible" htmlFor="register-display-name">
          <input
            id="register-display-name"
            name="displayName"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(formatDisplayNameInput(e.target.value))}
            className="input"
          />
        </Field>
        <Field
          label="Celular (Argentina)"
          htmlFor="register-phone"
          help="10 dígitos, con código de área, sin 0 ni 15."
        >
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center text-sm text-[var(--muted)]"
            >
              +54
            </span>
            <input
              id="register-phone"
              name="phoneLocal"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              required
              minLength={10}
              maxLength={10}
              pattern="[0-9]{10}"
              placeholder="1123456789"
              value={phoneLocal}
              onChange={(e) => setPhoneLocal(digitsOnly(e.target.value).slice(0, 10))}
              className="input pl-11"
            />
          </div>
        </Field>
        <Field label="Email" htmlFor="register-email">
          <input
            id="register-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            spellCheck={false}
            className="input"
          />
        </Field>
        <PasswordInput
          name="password"
          label={`Contraseña (mínimo ${PASSWORD_MIN_LENGTH} caracteres)`}
          required
          minLength={PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
        />
        <button type="submit" disabled={pending} className="btn btn-primary mt-1 w-full">
          <PendingLabel pending={pending} idle="Solicitar acceso" busyLabel="Enviando…" variant="primary" />
        </button>
      </form>
      <p className="mt-4 text-center text-[13px] text-[var(--muted)]">
        ¿Ya tenés cuenta?{" "}
        <Link
          href="/login"
          className="rounded-sm font-medium text-[var(--accent-text)] underline-offset-2 hover:underline"
        >
          Iniciar sesión
        </Link>
      </p>
    </>
  );
}
