"use client";

import { useState } from "react";
import { btnSecondary } from "@/lib/ui/styles";
import { PendingLabel } from "@/components/button-spinner";
import { MessageErrorDialog } from "./message-error-dialog";

export function MessageExportButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    setPending(true);
    try {
      const response = await fetch("/api/mensajes/export", { cache: "no-store", signal: AbortSignal.timeout(30_000) });
      if (!response.ok || !response.headers.get("content-type")?.includes("text/csv")) {
        setError(response.status === 403 ? "Tu sesión no permite exportar mensajes. Volvé a iniciar sesión o consultá a Administración." : "No pudimos generar el CSV. Intentá nuevamente en unos momentos.");
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url; link.download = "mensajes.csv"; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("No pudimos descargar el CSV. Revisá tu conexión y volvé a intentar.");
    } finally { setPending(false); }
  }
  return <><button type="button" className={btnSecondary} disabled={pending} onClick={download}><PendingLabel pending={pending} idle="Exportar CSV" busyLabel="Exportando…" variant="muted" /></button>
    {error && <MessageErrorDialog error={error} onClose={() => setError("")} />}</>;
}
