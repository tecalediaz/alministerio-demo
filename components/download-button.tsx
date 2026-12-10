"use client";

import { useRef, useState } from "react";
import { PendingLabel } from "@/components/button-spinner";
import { MessageErrorDialog } from "@/app/(dashboard)/mensajes/message-error-dialog";
import { btnSecondary } from "@/lib/ui/styles";

export function DownloadButton({ href, filename, label = "Descargar", busyLabel = "Descargando…", expectedContentType }: {
  href: string; filename: string; label?: string; busyLabel?: string; expectedContentType?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const downloading = useRef(false);

  async function download() {
    if (downloading.current) return;
    downloading.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(href, { cache: "no-store", signal: AbortSignal.timeout(30_000) });
      if (!response.ok || (expectedContentType && !response.headers.get("content-type")?.includes(expectedContentType))) {
        throw new Error(response.status === 401 || response.status === 403 ? "Tu sesión no permite descargar este archivo. Volvé a iniciar sesión." : "No pudimos descargar el archivo. Intentá nuevamente.");
      }
      const url = URL.createObjectURL(await response.blob());
      try {
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
      } finally { window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
    } catch (cause) {
      setError(cause instanceof Error && cause.message.startsWith("Tu sesión") ? cause.message : "No pudimos descargar el archivo. Revisá tu conexión y volvé a intentar.");
    } finally {
      downloading.current = false;
      setPending(false);
    }
  }

  return <>
    <button type="button" className={btnSecondary} disabled={pending} aria-busy={pending} onClick={download}>
      <PendingLabel pending={pending} idle={label} busyLabel={busyLabel} variant="muted" />
    </button>
    {error && <MessageErrorDialog error={error} onClose={() => setError("")} />}
  </>;
}
