"use client";

import { useEffect } from "react";
import { preparePwaInstall } from "@/components/pwa-install";

/** Captura el instalador nativo lo antes posible (hace falta para el botón de descarga). */
export function PwaBootstrap() {
  useEffect(() => {
    preparePwaInstall();
  }, []);
  return null;
}
