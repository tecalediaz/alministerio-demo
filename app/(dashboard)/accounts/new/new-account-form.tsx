"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createSocialAccountDocClientAction } from "@/app/actions/social-account-docs";
import { storeLastCreatedAccount } from "@/lib/accounts-last-created-storage";
import Link from "next/link";
import { PendingLabel } from "@/components/button-spinner";

export function NewAccountForm() {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="card mt-4 max-w-xl p-4 sm:p-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const name = String(fd.get("name") ?? "").trim();
        if (!name) {
          setError("El nombre es obligatorio.");
          return;
        }
        setError(null);
        setSubmitting(true);
        void (async () => {
          try {
            const res = await createSocialAccountDocClientAction(name);
            if ("error" in res) {
              setError(res.error);
              return;
            }
            storeLastCreatedAccount({
              id: res.id,
              name: res.name,
              slug: res.slug,
            });
            startTransition(() => {
              router.push(`/accounts/tabla/${res.id}`);
              router.refresh();
            });
          } finally {
            setSubmitting(false);
          }
        })();
      }}
    >
      <label htmlFor="account-name" className="field-label">
        Nombre de la cuenta
      </label>
      <input
        id="account-name"
        name="name"
        type="text"
        required
        maxLength={200}
        autoComplete="off"
        autoFocus
        disabled={submitting}
        placeholder="Ej. Deportes"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "account-name-error" : "account-name-help"}
        className="input"
      />
      {error ? (
        <p id="account-name-error" role="alert" className="field-error">
          {error}
        </p>
      ) : (
        <p id="account-name-help" className="field-help">
          Solo hace falta el nombre. Al crearla se abre la cuenta para cargar la documentación.
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Link href="/accounts" className="btn btn-ghost">
          Cancelar
        </Link>
        <button type="submit" disabled={submitting} className="btn btn-primary">
          <PendingLabel pending={submitting} idle="Crear cuenta" busyLabel="Creando…" variant="primary" />
        </button>
      </div>
    </form>
  );
}
