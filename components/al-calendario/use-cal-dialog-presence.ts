"use client";

import { useEffect, useState } from "react";

export const CAL_DIALOG_CLOSE_MS = 200;

/**
 * Mantiene el diálogo montado durante la animación de salida.
 */
export function useCalDialogPresence(open: boolean) {
  const [phase, setPhase] = useState<"closed" | "open" | "leaving">(
    open ? "open" : "closed",
  );

  useEffect(() => {
    if (open) {
      setPhase("open");
      return;
    }
    setPhase((current) => {
      if (current === "closed") return "closed";
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return "closed";
      }
      return "leaving";
    });
  }, [open]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const t = window.setTimeout(() => setPhase("closed"), CAL_DIALOG_CLOSE_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  return {
    mounted: phase !== "closed",
    leaving: phase === "leaving",
  };
}
