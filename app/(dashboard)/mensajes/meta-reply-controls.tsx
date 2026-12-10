"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useSyncExternalStore, useTransition } from "react";
import { sendMetaReplyAction } from "@/app/actions/meta";
import { PendingLabel } from "@/components/button-spinner";
import { metaCaseControls, sendFailurePrefix } from "@/lib/meta/cases";
import { MESSAGE_STATUSES, type MessageStatus } from "@/lib/messages/workflow";
import { btnPrimary } from "@/lib/ui/styles";
import { MessageErrorDialog } from "./message-error-dialog";

export type MetaCaseInfo = {
  conversationId: string;
  platform: "INSTAGRAM" | "FACEBOOK";
  pageId: string;
  lastInboundAt: string | null;
  sendError: string | null;
};

const noSubscription = () => () => {};

function asStatus(value: string): MessageStatus {
  return (MESSAGE_STATUSES as readonly string[]).includes(value) ? (value as MessageStatus) : "new";
}

/**
 * Debajo de la respuesta de un caso de Meta: "Enviar por Instagram" o, en Facebook, el enlace a Business Suite.
 * El bloqueo de Instagram depende de la hora: se calcula recién en el navegador, después de hidratar,
 * para que el server y el cliente no muestren algo distinto.
 */
export function MetaReplyControls({ caseId, meta, status, replyText }: { caseId: string; meta: MetaCaseInfo; status: string; replyText: string | null }) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);
  const [sending, startSending] = useTransition();
  const [error, setError] = useState("");
  const reasonId = useId();
  const controls = metaCaseControls({
    platform: meta.platform,
    pageId: meta.pageId,
    status: asStatus(status),
    replyText,
    lastInboundAt: meta.lastInboundAt ? new Date(meta.lastInboundAt) : null,
    now: new Date(),
  });

  if (controls.mode === "messenger") {
    return <div className="mt-3 space-y-1 text-sm">
      <p className="leading-relaxed text-[var(--muted)]">Facebook no deja responder desde AlMinisterio. Copiá la respuesta y enviala desde Meta Business Suite.</p>
      <a href={controls.inboxUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline">Abrir la bandeja de la Página</a>
    </div>;
  }

  const sendBlock = hydrated ? controls.sendBlock : null;

  function send() {
    setError("");
    startSending(async () => {
      try {
        const result = await sendMetaReplyAction(caseId, meta.lastInboundAt);
        if ("error" in result) setError(result.error);
      } catch {
        setError("No pudimos confirmar el envío. Actualizá la página y revisá la conversación antes de volver a intentar.");
      }
      router.refresh();
    });
  }

  return <div className="mt-3 space-y-2">
    {meta.sendError && <p className="text-sm leading-relaxed text-[var(--destructive)]">{sendFailurePrefix(meta.sendError)}{meta.sendError}</p>}
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
      {sendBlock && <p id={reasonId} className="text-sm leading-relaxed text-[var(--muted)]">{sendBlock}</p>}
      <button type="button" className={btnPrimary} disabled={!hydrated || sending || sendBlock !== null} aria-describedby={sendBlock ? reasonId : undefined} onClick={send}>
        <PendingLabel pending={sending} idle="Enviar por Instagram" busyLabel="Enviando…" />
      </button>
    </div>
    {error && <MessageErrorDialog error={error} onClose={() => setError("")} />}
  </div>;
}
