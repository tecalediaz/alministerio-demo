"use client";

import { useEffect } from "react";
import {
  applySystemTheme,
  applySystemThemeAnimated,
} from "@/lib/theme";

/**
 * Escucha el esquema del SO.
 * Debe montarse en el layout para que el tema siga al sistema en cualquier ruta.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Primera sync sin animación (ya lo hizo el script inline).
    applySystemTheme();

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = () => {
      applySystemThemeAnimated();
    };
    mq.addEventListener("change", onSchemeChange);

    return () => {
      mq.removeEventListener("change", onSchemeChange);
    };
  }, []);

  return <>{children}</>;
}
