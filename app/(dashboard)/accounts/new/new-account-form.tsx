"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createSocialAccountDocClientAction } from "@/app/actions/social-account-docs";
import { storeLastCreatedAccount } from "@/lib/accounts-last-created-storage";
import { PendingLabel } from "@/components/button-spinner";

export function NewAccountForm() {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="mx-auto max-w-md space-y-6"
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
      <div>
        <label
          htmlFor="account-name"
          className="text-sm font-medium text-[var(--foreground)]"
        >
          Nombre de la cuenta
        </label>
        <input
          id="account-name"
          name="name"
          type="text"
          required
          maxLength={200}
          autoComplete="off"
          disabled={submitting}
          placeholder="Ej. Deportes"
          className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
        />
        <p className="mt-2 text-xs text-[var(--muted)]">
          Solo el nombre por ahora. Después podés cargar la documentación en el
          detalle.
        </p>
      </div>
      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50"
        >
          <PendingLabel pending={submitting} idle="Crear cuenta" busyLabel="Creando…" variant="primary" />
        </button>
      </div>
    </form>
  );
}
