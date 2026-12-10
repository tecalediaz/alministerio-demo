"use client";

import { useEffect, useState } from "react";
import { btnSecondary, cardClass } from "@/lib/ui/styles";
import { MessageErrorDialog } from "./message-error-dialog";

export default function MessagesError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [open, setOpen] = useState(true);
  useEffect(() => { console.error("Messages page failed", error); setOpen(true); }, [error]);
  return <div className={`${cardClass} space-y-3 p-5`}>
    <h1 className="text-xl font-semibold">No pudimos cargar Mensajes</h1>
    <p className="text-sm">Revisá tu conexión y volvé a intentar en unos momentos.</p>
    <button type="button" className={btnSecondary} onClick={reset}>Reintentar</button>
    {open && <MessageErrorDialog error="No pudimos cargar los datos de Mensajes. Revisá tu conexión y volvé a intentar en unos momentos." onClose={() => setOpen(false)} />}
  </div>;
}
