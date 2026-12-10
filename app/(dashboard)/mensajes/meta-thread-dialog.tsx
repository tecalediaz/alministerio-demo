"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { deleteMetaConversationAction, getMetaThreadAction, type MetaThreadView } from "@/app/actions/meta";
import { PendingLabel } from "@/components/button-spinner";
import { Dialog } from "@/components/ui/dialog";
import { IconTrash } from "@/components/ui/icons";
import { attachmentLabel } from "@/lib/meta/cases";
import { MESSAGE_LOAD_TIME_ZONE } from "@/lib/messages/load-details";

const sentAtFormat = new Intl.DateTimeFormat("es-AR", { timeZone: MESSAGE_LOAD_TIME_ZONE, dateStyle: "short", timeStyle: "short" });

function formatSentAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : sentAtFormat.format(date);
}

/** Los enlaces de adjuntos vienen de Meta: solo se abren si son https. */
function safeAttachmentUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

const DELETE_TEXT = "Se borran todos los mensajes de esta conversación y sus consultas M. Queda registrado quién la borró. No se puede deshacer.";

export function MetaThreadDialog({ conversationId, caseNumber, personName, canDelete, onClose }: {
  conversationId: string;
  caseNumber: number;
  personName: string;
  canDelete: boolean;
  onClose: () => void;
}) {
  const close = useRef(onClose);
  const [thread, setThread] = useState<MetaThreadView | null>(null);
  const [loadError, setLoadError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, startDeleting] = useTransition();

  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    let active = true;
    getMetaThreadAction(conversationId)
      .then((result) => {
        if (!active) return;
        if ("error" in result) setLoadError(result.error);
        else setThread(result.thread);
      })
      .catch(() => { if (active) setLoadError("No pudimos cargar la conversación. Revisá tu conexión y volvé a abrirla."); });
    return () => { active = false; };
  }, [conversationId]);

  function confirmDelete() {
    setDeleteError("");
    startDeleting(async () => {
      try {
        const result = await deleteMetaConversationAction(conversationId);
        if ("error" in result) { setDeleteError(result.error); return; }
        // La acción revalida /mensajes: el caso desaparece de la bandeja sin otra recarga.
        close.current();
      } catch {
        setDeleteError("No pudimos borrar la conversación. Revisá tu conexión y volvé a intentar.");
      }
    });
  }

  const person = thread?.userName ?? personName;
  // La confirmación va en el mismo diálogo: no se abre otro encima.
  const footer = confirming
    ? <>
      <button type="button" className="btn btn-secondary" disabled={deleting} onClick={() => { setConfirming(false); setDeleteError(""); }}>Cancelar</button>
      <button type="button" className="btn btn-danger" disabled={deleting} onClick={confirmDelete}><PendingLabel pending={deleting} idle="Borrar conversación" busyLabel="Borrando…" /></button>
    </>
    : <>
      {canDelete && <button type="button" className="btn btn-danger-quiet mr-auto" disabled={!thread} onClick={() => { setDeleteError(""); setConfirming(true); }}><IconTrash /><span className="label-long">Borrar conversación</span><span className="label-short">Borrar</span></button>}
      <button type="button" className="btn btn-secondary" onClick={onClose}>Cerrar</button>
    </>;

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      busy={deleting}
      title={`Conversación de M-${caseNumber}`}
      description={<span className="break-words">{thread ? `${thread.platform === "INSTAGRAM" ? "Instagram" : "Facebook"} · ` : ""}{person}</span>}
      footer={footer}
    >
      {confirming && <div role="alert" className="banner banner-warning mb-3 flex-col gap-1">
        <p className="font-medium">Vas a borrar esta conversación</p>
        <p className="leading-relaxed">{DELETE_TEXT}</p>
      </div>}
      {deleteError && <p role="alert" className="banner banner-danger mb-3">{deleteError}</p>}
      {loadError ? <p role="alert" className="banner banner-danger">{loadError}</p>
        : !thread ? <p className="text-sm text-[var(--muted)]" aria-live="polite">Cargando la conversación…</p>
        : thread.messages.length === 0 ? <p className="text-sm text-[var(--muted)]">No hay mensajes guardados en esta conversación.</p>
        : <ol className="grid gap-2">{thread.messages.map((message, index) => {
          const outgoing = message.direction === "out";
          const who = outgoing ? (message.sentByName ? `Enviado por ${message.sentByName}` : "Enviado desde la red") : person;
          const sentAt = formatSentAt(message.sentAt);
          return <li key={index} className={`rounded-lg px-3 py-2 ${outgoing ? "ml-6 bg-[var(--accent-bg)] sm:ml-12" : "mr-6 border border-[var(--border)] sm:mr-12"}`}>
            <p className="break-words text-xs text-[var(--muted)]">{who}{sentAt ? ` · ${sentAt}` : ""}</p>
            {message.text && <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed">{message.text}</p>}
            {message.attachments.length > 0 && <ul className="mt-1 grid gap-1 text-[13px]">{message.attachments.map((attachment, attachmentIndex) => {
              const url = safeAttachmentUrl(attachment.url);
              const label = attachmentLabel(attachment.type);
              return <li key={attachmentIndex}>{url
                ? <a href={url} target="_blank" rel="noopener noreferrer" className="text-[var(--accent-text)] underline">Ver adjunto ({label})</a>
                : <span className="text-[var(--muted)]">Adjunto ({label}) sin enlace</span>}</li>;
            })}</ul>}
          </li>;
        })}</ol>}
    </Dialog>
  );
}
