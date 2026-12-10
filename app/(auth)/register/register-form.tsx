"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import type { ActionState } from "@/app/actions/auth";
import { PendingLabel } from "@/components/button-spinner";
import { PasswordInput } from "@/components/password-input";
import { formatDisplayNameInput } from "@/lib/display-name";
import { digitsOnly } from "@/lib/phone-ar";
import { btnPrimary, inputClass, labelClass } from "@/lib/ui/styles";
import { PendingDuplicateNotice } from "../pending-duplicate-notice";
import { preparePwaInstall, RegisterInstallApp } from "./register-install-app";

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
      <div className="space-y-4">
        <p className="text-lg font-semibold tracking-tight text-[var(--foreground)]">
          Solicitud enviada
        </p>
        <p className="hidden text-sm leading-relaxed text-[var(--muted)] lg:block">
          Hay que esperar hasta que un administrador acepte tu solicitud. Cuando
          te acepten, entrá con el mismo correo y contraseña.
        </p>
        <div className="space-y-4 lg:hidden">
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            Mientras un administrador acepta tu solicitud, te recomendamos que
            descargues esta app web en tu celular: más velocidad y una
            experiencia más fluida.
          </p>
          <RegisterInstallApp />
        </div>
        <Link
          href="/login"
          className="inline-flex min-h-11 w-full items-center justify-center py-2.5 text-sm font-medium text-[var(--accent)] underline-offset-2 outline-none transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          Ir a ingresar
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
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
        <label htmlFor="register-display-name" className={labelClass}>
          Nombre visible
        </label>
        <input
          id="register-display-name"
          name="displayName"
          type="text"
          autoComplete="name"
          value={displayName}
          onChange={(e) => setDisplayName(formatDisplayNameInput(e.target.value))}
          className={`mt-1.5 ${inputClass}`}
        />
      </div>
      <div>
        <label htmlFor="register-phone" className={labelClass}>
          Celular (Argentina)
        </label>
        <div className="mt-1.5 flex min-h-11 rounded-md border border-[var(--border)] bg-[var(--card)] focus-within:ring-2 focus-within:ring-[var(--ring)]">
          <span className="flex shrink-0 items-center border-r border-[var(--border)] px-3 py-2 font-mono text-sm text-[var(--muted)]">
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
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none"
          />
        </div>
      </div>
      <div>
        <label htmlFor="register-email" className={labelClass}>
          Email
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          spellCheck={false}
          className={`mt-1.5 ${inputClass}`}
        />
      </div>
      <PasswordInput
        name="password"
        label="Contraseña (mín. 8)"
        required
        minLength={8}
        autoComplete="new-password"
      />
      <button
        type="submit"
        disabled={pending}
        className={`${btnPrimary} w-full`}
      >
        <PendingLabel pending={pending} idle="Solicitar acceso" busyLabel="Enviando…" variant="primary" />
      </button>
      <p className="text-center text-sm text-[var(--muted)]">
        ¿Ya tenés cuenta?{" "}
        <Link href="/login" className="font-medium text-[var(--accent)] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
          Ingresar
        </Link>
      </p>
    </form>
  );
}
