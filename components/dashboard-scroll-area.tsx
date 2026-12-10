"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Al cambiar de ruta, el scroll vuelve arriba (el contenedor principal del dashboard).
 */
export function DashboardScrollArea({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [pathname]);

  const calendarioViewportLock =
    pathname === "/al-calendario" ||
    (pathname != null && pathname.startsWith("/al-calendario/"));
  const lockViewport = calendarioViewportLock;
  /* Calendario y tablas de credenciales usan todo el ancho; el resto se lee mejor acotado. */
  const wide = calendarioViewportLock || (pathname != null && pathname.startsWith("/accounts/tabla"));
  const maxWidth = wide ? "max-w-[1600px]" : "max-w-[var(--page-max)]";

  const pad =
    "px-[var(--page-px)] pt-[var(--header-top)] pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]";

  const mergedClassName = [
    className,
    "min-h-0",
    lockViewport
      ? `flex flex-col overflow-y-hidden overscroll-none ${pad}`
      : `overflow-y-auto overscroll-y-contain ${pad}`,
    calendarioViewportLock ? "dashboard-main-scroll-calendar" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div ref={ref} className={mergedClassName}>
      <div
        className={
          lockViewport
            ? `mx-auto flex min-h-0 min-w-0 w-full ${maxWidth} flex-1 flex-col`
            : `mx-auto min-w-0 w-full ${maxWidth}`
        }
      >
        {children}
      </div>
    </div>
  );
}
