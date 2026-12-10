"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { EmptyState } from "@/components/empty-state";
import { IconRefresh } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";

/** Error inesperado en una pantalla del panel: explica, deja reintentar y volver al inicio. */
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error("Falló una pantalla del panel", error.digest ?? error.message);
  }, [error]);

  // Reintentar vuelve a pedir los datos al servidor, no solo a dibujar la pantalla.
  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <div className="pb-12">
      <div role="alert" className="card">
        <EmptyState
          title="No pudimos mostrar esta pantalla"
          description="Algo falló al cargarla. Tus datos guardados no se perdieron. Probá de nuevo en unos segundos; si sigue igual, avisá a Administración."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-primary" onClick={retry}>
                <IconRefresh />
                Reintentar
              </button>
              <Link href="/" className="btn btn-secondary">
                <ShortLabel long="Volver al inicio" short="Inicio" />
              </Link>
            </div>
          }
        />
      </div>
    </div>
  );
}
