"use client";

import { Dialog } from "@/components/ui/dialog";

/** Aviso que pide leerlo antes de seguir. Para fallas menores usá `useToast()`. */
export function MessageErrorDialog({ error, onClose, title = "No se pudo completar la acción" }: { error: string; onClose: () => void; title?: string }) {
  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      footer={<button type="button" className="btn btn-secondary" onClick={onClose}>Entendido</button>}
    >
      <p className="text-sm leading-relaxed text-[var(--muted)]">{error}</p>
    </Dialog>
  );
}
