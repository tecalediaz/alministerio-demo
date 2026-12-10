"use client";

import { useEffect } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { IconRefresh } from "@/components/ui/icons";

export default function MessagesError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("Messages page failed", error); }, [error]);
  return (
    <div className="space-y-4 pb-12">
      <PageHeader title="Mensajes" />
      <div role="alert" className="card">
        <EmptyState
          title="No pudimos cargar Mensajes"
          description="Revisá tu conexión y volvé a intentar en unos momentos."
          action={<button type="button" className="btn btn-secondary" onClick={reset}><IconRefresh />Reintentar</button>}
        />
      </div>
    </div>
  );
}
