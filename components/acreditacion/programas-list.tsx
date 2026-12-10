"use client";

import { useRef, useState, useTransition } from "react";
import { deleteProgramaAction, type AcreditacionTramiteDTO } from "@/app/actions/acreditacion";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { EmptyState } from "@/components/empty-state";
import { PendingLink } from "@/components/pending-link";
import { IconTrash } from "@/components/ui/icons";
import { MoreMenu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";

export function ProgramasList({ programas, canDelete, scopeParam }: { programas: AcreditacionTramiteDTO[]; canDelete: boolean; scopeParam?: string }) {
  const toast = useToast();
  const [target, setTarget] = useState<AcreditacionTramiteDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startDelete] = useTransition();
  const submitting = useRef(false);
  const query = scopeParam ? `?area=${encodeURIComponent(scopeParam)}` : "";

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
        // La acción revalida la sección: la lista se actualiza sola.
        toast.success("Programa eliminado");
      } catch {
        setError("No se pudo completar la eliminación. Revisá tu conexión y actualizá la página antes de reintentar.");
      } finally {
        submitting.current = false;
      }
    });
  }

  if (!programas.length) {
    return (
      <div className="card">
        <EmptyState
          title="Todavía no hay programas"
          description="Un programa reúne las fechas de acreditación de un pago y se muestra en la página pública."
          action={
            <PendingLink href={`/acreditacion/nuevo${query}`} className="btn btn-secondary">
              Crear programa
            </PendingLink>
          }
        />
      </div>
    );
  }

  return (
    <>
      <div className="table-wrap">
        <table className="data-table stack-sm">
          <thead>
            <tr>
              <th scope="col">Programa</th>
              <th scope="col">Estado</th>
              <th scope="col"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {programas.map((programa) => {
              const href = `/acreditacion/${programa.id}${query}`;
              return (
                <tr key={programa.id}>
                  <td className="min-w-0">
                    <PendingLink href={href} className="font-medium break-words text-[var(--foreground)] hover:text-[var(--accent-text)] hover:underline">
                      {programa.title}
                    </PendingLink>
                  </td>
                  <td data-label="Estado" className="sm:w-40">
                    <span className={`badge ${programa.published ? "badge-success" : ""}`}>
                      {programa.published ? "Publicado" : "Sin publicar"}
                    </span>
                  </td>
                  <td className="cell-actions sm:w-px">
                    <div className="inline-flex items-center gap-1">
                      <PendingLink href={href} className="btn btn-secondary btn-sm" aria-label={`Abrir ${programa.title}`}>
                        Abrir
                      </PendingLink>
                      {canDelete ? (
                        <MoreMenu
                          ariaLabel={`Más acciones de ${programa.title}`}
                          className="btn btn-ghost btn-icon btn-sm"
                          actions={[
                            {
                              label: "Eliminar",
                              icon: <IconTrash />,
                              danger: true,
                              disabled: pending,
                              onSelect: () => {
                                setError(null);
                                setTarget(programa);
                              },
                            },
                          ]}
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ConfirmDeleteDialog
        open={Boolean(target)}
        onClose={close}
        onConfirm={confirm}
        title="Eliminar programa"
        description={
          target ? (
            <>
              Se eliminará <strong>{target.title}</strong> junto con sus acreditaciones y dejará de aparecer en la página pública. Esta acción no se puede deshacer.
            </>
          ) : undefined
        }
        pending={pending}
        error={error}
      />
    </>
  );
}
