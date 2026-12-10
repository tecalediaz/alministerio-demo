"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteProgramaAction, type AcreditacionTramiteDTO } from "@/app/actions/acreditacion";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { PendingLink } from "@/components/pending-link";
import { btnGhost, cardClass } from "@/lib/ui/styles";

export function ProgramasList({ programas, canDelete, scopeParam }: { programas: AcreditacionTramiteDTO[]; canDelete: boolean; scopeParam?: string }) {
  const router = useRouter();
  const [target, setTarget] = useState<AcreditacionTramiteDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startDelete] = useTransition();
  const submitting = useRef(false);

  function close() {
    if (pending || submitting.current) return;
    setTarget(null);
    setError(null);
  }

  function confirm() {
    if (!canDelete || !target || pending || submitting.current) return;
    const id = target.id;
    submitting.current = true;
    setError(null);
    startDelete(async () => {
      try {
        const result = await deleteProgramaAction(id);
        if (!result.ok) {
          setError(result.error ?? "No se pudo eliminar el programa. Intentá nuevamente.");
          return;
        }
        setTarget(null);
        router.refresh();
      } catch {
        setError("No se pudo completar la eliminación. Revisá tu conexión y actualizá la página antes de reintentar.");
      } finally {
        submitting.current = false;
      }
    });
  }

  return <>
    {programas.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {programas.map(programa => <li key={programa.id} className={`${cardClass} relative min-w-0`}>
        <PendingLink href={`/acreditacion/${programa.id}${scopeParam?`?area=${encodeURIComponent(scopeParam)}`:""}`} className={`block rounded-2xl p-5 ${canDelete ? "pr-16" : ""}`}>
          <div className="min-w-0 text-left">
            <h2 className="break-words font-semibold">{programa.title}</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">{programa.published ? "Publicado" : "Sin publicar"}</p>
          </div>
        </PendingLink>
        {canDelete ? <button type="button" disabled={pending} aria-label={`Eliminar programa ${programa.title}`} title="Eliminar programa"
          className={`${btnGhost} absolute top-3 right-3 h-10 w-10 p-0`}
          onClick={() => { setError(null); setTarget(programa); }}>
          <svg aria-hidden="true" className="size-5 text-[var(--destructive)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" />
          </svg>
        </button> : null}
      </li>)}
    </ul> : <p>Todavía no hay programas.</p>}
    <ConfirmDeleteDialog open={Boolean(target)} onClose={close} onConfirm={confirm} title="Eliminar programa"
      description={target ? <>Se eliminará <strong>{target.title}</strong> junto con sus acreditaciones y dejará de aparecer en la página pública. Esta acción no se puede deshacer.</> : undefined}
      pending={pending} error={error} />
  </>;
}
