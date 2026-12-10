import type { Metadata } from "next";
import { PendingLink } from "@/components/pending-link";

export const metadata: Metadata = {
  title: "404",
  description: "Página no encontrada",
};

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--background)] px-4 py-8 text-center">
      <p className="text-[13px] font-medium tabular-nums text-[var(--muted)]">Error 404</p>
      <h1 className="mt-1 text-lg font-semibold text-[var(--foreground)]">Página no encontrada</h1>
      <p className="mt-2 max-w-sm text-sm text-[var(--muted)]">
        La dirección no existe o fue movida. Revisá el enlace o volvé al inicio.
      </p>
      <PendingLink variant="primary" href="/" className="btn btn-primary mt-5">
        Ir al inicio
      </PendingLink>
    </div>
  );
}
