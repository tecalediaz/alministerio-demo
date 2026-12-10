"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { deleteMetaConversationAction, getMetaThreadAction, type MetaThreadView } from "@/app/actions/meta";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { handleFocusTrap } from "@/lib/focus-trap";
import { attachmentLabel } from "@/lib/meta/cases";
import { MESSAGE_LOAD_TIME_ZONE } from "@/lib/messages/load-details";
import { btnGhost, btnSecondary, dialogPanelClass } from "@/lib/ui/styles";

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
  const router = useRouter();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const confirmingRef = useRef(false);
  const titleId = useId();
  const [thread, setThread] = useState<MetaThreadView | null>(null);
  const [loadError, setLoadError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleted, setDeleted] = useState(false);
  const [deleting, startDeleting] = useTransition();

  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => { confirmingRef.current = confirming; }, [confirming]);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const host = document.getElementById("dashboard-main");
    const previousZIndex = host?.style.zIndex;
    const scroller = host?.querySelector<HTMLElement>(".dashboard-main-scroll");
    const previousOverflow = scroller?.style.overflow;
    if (host) host.style.zIndex = "100";
    if (scroller) scroller.style.overflow = "hidden";
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      // Con la confirmación abierta, las teclas son de ella.
      if (confirmingRef.current) return;
      if (event.key === "Escape") { event.preventDefault(); close.current(); }
      else handleFocusTrap(event, panel.current);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (host) host.style.zIndex = previousZIndex ?? "";
      if (scroller) scroller.style.overflow = previousOverflow ?? "";
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);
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
  // Se cierra un render después que la confirmación, así cada diálogo devuelve el scroll y el foco en orden.
  useEffect(() => {
    if (!deleted) return;
    close.current();
    router.refresh();
  }, [deleted, router]);

  function confirmDelete() {
    setDeleteError("");
    startDeleting(async () => {
      try {
        const result = await deleteMetaConversationAction(conversationId);
        if ("error" in result) { setDeleteError(result.error); return; }
        setConfirming(false);
        setDeleted(true);
      } catch {
        setDeleteError("No pudimos borrar la conversación. Revisá tu conexión y volvé a intentar.");
      }
    });
  }

  if (typeof document === "undefined") return null;
  const host = document.getElementById("dashboard-main");
  if (!host) return null;
  const person = thread?.userName ?? personName;

  return <>
    {createPortal(<div className="absolute inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4 backdrop-blur-[8px]" onClick={onClose}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} className={dialogPanelClass} onClick={(event) => event.stopPropagation()}>
        <div className="flex shrink-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-xl font-semibold">Conversación de M-{caseNumber}</h2>
            <p className="mt-1 break-words text-sm text-[var(--muted)]">{thread ? `${thread.platform === "INSTAGRAM" ? "Instagram" : "Facebook"} · ` : ""}{person}</p>
          </div>
          <button type="button" className={`${btnGhost} !size-9 shrink-0 !p-0`} onClick={onClose} aria-label="Cerrar conversación">
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          {loadError ? <p role="alert" className="rounded-md bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)]">{loadError}</p>
            : !thread ? <p className="text-sm text-[var(--muted)]" aria-live="polite">Cargando la conversación…</p>
            : thread.messages.length === 0 ? <p className="text-sm text-[var(--muted)]">No hay mensajes guardados en esta conversación.</p>
            : <ol className="grid gap-3">{thread.messages.map((message, index) => {
              const outgoing = message.direction === "out";
              const who = outgoing ? (message.sentByName ? `Enviado por ${message.sentByName}` : "Enviado desde la red") : person;
              return <li key={index} className={`rounded-2xl p-3 ${outgoing ? "ml-8 bg-[var(--muted-bg)]" : "mr-8 border border-[var(--border)]"}`}>
                <p className="break-words text-xs text-[var(--muted)]">{who}{formatSentAt(message.sentAt) ? ` · ${formatSentAt(message.sentAt)}` : ""}</p>
                {message.text && <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{message.text}</p>}
                {message.attachments.length > 0 && <ul className="mt-1 grid gap-1 text-sm">{message.attachments.map((attachment, attachmentIndex) => {
                  const url = safeAttachmentUrl(attachment.url);
                  const label = attachmentLabel(attachment.type);
                  return <li key={attachmentIndex}>{url
                    ? <a href={url} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline">Ver adjunto ({label})</a>
                    : <span className="text-[var(--muted)]">Adjunto ({label}) sin enlace</span>}</li>;
                })}</ul>}
              </li>;
            })}</ol>}
        </div>
        {canDelete && <div className="mt-4 flex shrink-0 justify-end">
          <button type="button" className={`${btnSecondary} text-[var(--destructive)]`} disabled={!thread || deleting} onClick={() => { setDeleteError(""); setConfirming(true); }}>Borrar conversación</button>
        </div>}
      </div>
    </div>, host)}
    {canDelete && <ConfirmDeleteDialog
      open={confirming}
      portalContainerId="dashboard-main"
      overlayClassName="absolute inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4 backdrop-blur-[8px]"
      title="Borrar conversación"
      titleId={`borrar-conversacion-${conversationId}`}
      description={DELETE_TEXT}
      confirmButtonText="Borrar"
      pendingButtonText="Borrando…"
      pending={deleting}
      error={deleteError || null}
      onClose={() => { if (!deleting) setConfirming(false); }}
      onConfirm={confirmDelete}
    />}
  </>;
}
