"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { useAreaWorkspace } from "@/components/areas/area-workspace-provider";

/**
 * Protege lo escrito en un formulario.
 *
 * - Con `dirty` en true, recargar o cerrar la pestaña pide confirmación del navegador,
 *   y la barra lateral pide confirmar antes de salir.
 * - `guard(accion)` ejecuta la acción (cerrar, cancelar, volver) si no hay cambios;
 *   si los hay, muestra "Cambios sin guardar" y la ejecuta solo si se descartan.
 * - `dialog` va renderizado dentro del componente que usa el hook.
 *
 * Uso:
 *   const { guard, dialog } = useUnsavedGuard(texto !== inicial);
 *   <Dialog onClose={() => guard(cerrar)}>…{dialog}</Dialog>
 */
export function useUnsavedGuard(dirty: boolean): {
  guard: (action: () => void) => void;
  dialog: ReactNode;
} {
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const register = useAreaWorkspace()?.register;
  const [pending, setPending] = useState<(() => void) | null>(null);

  useEffect(() => register?.(() => dirtyRef.current), [register]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const guard = useCallback((action: () => void) => {
    if (!dirtyRef.current) {
      action();
      return;
    }
    setPending(() => action);
  }, []);

  const dialog = (
    <ConfirmDeleteDialog
      open={pending !== null}
      onClose={() => setPending(null)}
      onConfirm={() => {
        const action = pending;
        setPending(null);
        dirtyRef.current = false;
        action?.();
      }}
      title="Cambios sin guardar"
      description="Hay datos sin guardar en este formulario. Podés seguir editando o descartarlos."
      confirmButtonText="Descartar cambios"
      cancelButtonText="Seguir editando"
      titleId="unsaved-guard-title"
    />
  );

  return { guard, dialog };
}
