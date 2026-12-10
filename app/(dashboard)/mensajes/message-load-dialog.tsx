"use client";

import { Dialog } from "@/components/ui/dialog";
import type { MessageLoadDetails } from "@/lib/messages/load-details";

export function MessageLoadDialog({ caseNumber, details, onClose }: { caseNumber: number; details: MessageLoadDetails; onClose: () => void }) {
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Carga de M-${caseNumber}`}
      footer={<button type="button" className="btn btn-secondary" onClick={onClose}>Cerrar</button>}
    >
      <dl className="grid gap-3 text-sm">
        <div>
          <dt className="text-xs text-[var(--muted)]">{details.whoLabel}</dt>
          <dd className="mt-0.5 break-words font-medium">{details.whoValue}</dd>
          {details.whoNote ? <dd className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">{details.whoNote}</dd> : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-xs text-[var(--muted)]">Fecha</dt>
            <dd className="mt-0.5">{details.date}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--muted)]">Hora</dt>
            <dd className="mt-0.5">{details.time}</dd>
          </div>
        </div>
      </dl>
    </Dialog>
  );
}
