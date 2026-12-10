"use client";

import { useId, useState, useSyncExternalStore, useTransition } from "react";
import { sendMetaReplyAction } from "@/app/actions/meta";
import { PendingLabel } from "@/components/button-spinner";
import { metaCaseControls, sendFailurePrefix } from "@/lib/meta/cases";
import { MESSAGE_STATUSES, type MessageStatus } from "@/lib/messages/workflow";
import { IconExternal, IconSend } from "@/components/ui/icons";
import type { MetaCaseInfo } from "@/lib/messages/board-row";

export type { MetaCaseInfo } from "@/lib/messages/board-row";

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
    return <div className="banner banner-info mt-3 flex-col sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0 leading-relaxed">Facebook no deja responder desde AlMinisterio. Copiá la respuesta y enviala desde Meta Business Suite.</p>
      <a href={controls.inboxUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm shrink-0"><IconExternal />Abrir Business Suite</a>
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
      // La acción ya revalida /mensajes: la tarjeta se actualiza sola, sin otra recarga.
    });
  }

  return <div className="mt-3 space-y-2">
    {meta.sendError && <p className="banner banner-danger">{sendFailurePrefix(meta.sendError)}{meta.sendError}</p>}
    {error && <p role="alert" className="banner banner-danger">{error}</p>}
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <button type="button" className="btn btn-secondary btn-sm" disabled={!hydrated || sending || sendBlock !== null} aria-describedby={sendBlock ? reasonId : undefined} onClick={send}>
        {!sending && <IconSend />}
        <PendingLabel pending={sending} idle="Enviar por Instagram" busyLabel="Enviando…" variant="muted" />
      </button>
      {sendBlock && <p id={reasonId} className="min-w-0 text-[13px] leading-relaxed text-[var(--muted)]">{sendBlock}</p>}
    </div>
  </div>;
}
