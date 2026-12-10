"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Secciones del panel. Cada una es una función aparte en Vercel y arranca en frío la primera vez. */
const SECTIONS = [
  "/",
  "/mensajes",
  "/al-calendario",
  "/difusion",
  "/accounts",
  "/avisos",
  "/users",
  "/organizacion",
  "/pagina/tramites?area=todas",
];

/**
 * Solo modo demo. Una vez adentro, pide las secciones en segundo plano de a una para que
 * ya estén listas cuando la persona haga clic y no espere el arranque en frío de cada una.
 */
export function DemoWarmup() {
  const pathname = usePathname();
  const inside = pathname !== "/login" && !pathname.startsWith("/registro") && !pathname.startsWith("/recuperar");

  useEffect(() => {
    if (!inside || sessionStorage.getItem("demo-warm") === "1") return;
    sessionStorage.setItem("demo-warm", "1");
    let cancelled = false;
    const run = async () => {
      for (const path of SECTIONS) {
        if (cancelled) return;
        try {
          await fetch(path, { headers: { RSC: "1" }, credentials: "same-origin", cache: "no-store" });
        } catch {
          return;
        }
      }
    };
    const timer = window.setTimeout(run, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inside]);

  return null;
}
