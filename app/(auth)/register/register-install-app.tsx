"use client";

import { useCallback, useEffect, useState } from "react";
import {
  installAppFromGesture,
  isStandaloneDisplay,
  preparePwaInstall,
} from "@/components/pwa-install";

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
      <p className="rounded-lg bg-[var(--accent)]/10 px-3 py-2 text-sm text-[var(--foreground)]">
        La app ya está instalada en este celular.
      </p>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void install()}
      disabled={busy}
      aria-label="Descargar app"
      className="block w-full disabled:opacity-50"
    >
      <img
        src="/botondescarga.svg"
        alt=""
        width={1941}
        height={536}
        className="h-auto w-full"
        decoding="async"
      />
    </button>
  );
}
