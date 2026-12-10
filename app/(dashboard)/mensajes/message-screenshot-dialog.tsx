"use client";

import Image from "next/image";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";

export function MessageScreenshotDialog({ id, caseNumber, onClose }: { id: string; caseNumber: number; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={`Captura de M-${caseNumber}`}
      footer={<button type="button" className="btn btn-secondary" onClick={onClose}>Cerrar</button>}
    >
      {failed
        ? <p role="alert" className="banner banner-danger">No pudimos cargar la captura. Revisá tu conexión y volvé a abrirla. Si el mensaje fue eliminado, actualizá la página.</p>
        : <div className="overflow-hidden rounded-md border border-[var(--border-soft)] bg-[var(--background)]">
          <Image src={`/api/mensajes/${id}/captura`} onError={() => setFailed(true)} alt={`Captura del mensaje M-${caseNumber}`} width={1000} height={1200} unoptimized className="mx-auto h-auto max-h-[70dvh] w-auto max-w-full object-contain" />
        </div>}
    </Dialog>
  );
}
