"use client";

import { useCallback, useEffect, useState } from "react";
import { PendingLabel } from "@/components/button-spinner";
import {
  installAppFromGesture,
  isStandaloneDisplay,
  preparePwaInstall,
} from "@/components/pwa-install";
import { IconDownload } from "@/components/ui/icons";

export { preparePwaInstall };

/** Botón de instalar la app. El padre lo oculta en desktop. */
export function RegisterInstallApp() {
  const [standalone, setStandalone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    preparePwaInstall();
    setStandalone(isStandaloneDisplay());
    const onInstalled = () => setStandalone(true);
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  const install = useCallback(async () => {
    setBusy(true);
    try {
      const result = await installAppFromGesture();
      if (result === "installed") setStandalone(true);
    } catch {
      /* Canceló el diálogo nativo o Compartir. */
    } finally {
      setBusy(false);
    }
  }, []);

  if (standalone) {
    return (
      <p role="status" className="banner banner-success">
        La app ya está instalada en este celular.
      </p>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void install()}
      disabled={busy}
      className="btn btn-primary w-full"
    >
      {busy ? null : <IconDownload />}
      <PendingLabel pending={busy} idle="Instalar la app" busyLabel="Instalando…" variant="primary" />
    </button>
  );
}
