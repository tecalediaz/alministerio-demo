
import { PendingLink } from "@/components/pending-link";
import type { Metadata } from "next";
import { btnPrimary } from "@/lib/ui/styles";

export const metadata: Metadata = {
  title: "404",
  description: "Página no encontrada",
};

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--background)] px-4">
      <p className="text-5xl font-bold tabular-nums tracking-tight text-[var(--accent)]">
        404
      </p>
      <h1 className="mt-4 text-lg font-semibold">Página no encontrada</h1>
      <p className="mt-2 max-w-sm text-center text-sm text-[var(--muted)]">
        La dirección no existe o fue movida.
      </p>
      <PendingLink variant="primary" href="/" className={`${btnPrimary} mt-6`}>
        Ir al inicio
      </PendingLink>
    </div>
  );
}
