"use client";

import { useState, useTransition } from "react";
import { signOutEverywhereAction } from "@/app/actions/auth";
import { PendingLabel } from "@/components/button-spinner";
import { ShortLabel } from "@/components/ui/label";

/**
 * Sección "Sesiones" de Configuración. Cierra la sesión en todos los dispositivos
 * (incluido este) subiendo la versión de acceso de la cuenta. El "Cerrar sesión"
 * de siempre sigue cerrando solo este navegador.
 */
export function SignOutEverywhereSection() {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = () => {
    setError(null);
    startTransition(async () => {
      const result = await signOutEverywhereAction();
      if (result?.error) setError(result.error);
    });
  };

  return (
    <section className="mt-4 border-t border-[var(--border-soft)] pt-4" aria-labelledby="settings-sessions-title">
      <h3 id="settings-sessions-title" className="text-sm font-semibold text-[var(--foreground)]">
        Sesiones
      </h3>
      <p className="field-help mt-0.5">
        Si entraste desde otra computadora o un celular que ya no usás, cerrá la sesión en todos lados. También se cierra acá.
      </p>
      {error ? (
        <p role="alert" className="field-error mt-1">
          {error}
        </p>
      ) : null}
      {confirming ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={run} disabled={pending} className="btn btn-danger btn-sm">
            <PendingLabel pending={pending} idle="Sí, cerrar todas" busyLabel="Cerrando…" variant="primary" />
          </button>
          <button type="button" onClick={() => setConfirming(false)} disabled={pending} className="btn btn-secondary btn-sm">
            Cancelar
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="btn btn-secondary btn-sm mt-2">
          <ShortLabel long="Cerrar sesión en todos los dispositivos" short="Cerrar todas las sesiones" />
        </button>
      )}
    </section>
  );
}
