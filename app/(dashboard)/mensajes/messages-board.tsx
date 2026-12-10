"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { deleteMessageAction, editMessageAction, prepareInlineMessageReplyAction, saveInlineMessageReplyAction, storeInlineMessageReplyAction } from "@/app/actions/messages";
import { PendingLabel } from "@/components/button-spinner";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { PageHeader } from "@/components/page-header";
import { messageLoadDetails } from "@/lib/messages/load-details";
import { areaUnansweredCounts, messageHasNoReply } from "@/lib/messages/unanswered";
import { buildAreaWhatsappText, resolveWhatsappDraft, type MessagePlatform } from "@/lib/messages/workflow";
import { badgeClass, btnGhost, btnPrimary, btnSecondary, cardClass, inputClass, labelClass, textareaClass } from "@/lib/ui/styles";
import { InlineMessageForm, platformLabels, type MessageAccount } from "./inline-message-form";
import { MessageCopyButton } from "./message-copy-button";
import { MessageScreenshotDialog } from "./message-screenshot-dialog";
import { MessageExportButton } from "./message-export-button";
import { MessageErrorDialog } from "./message-error-dialog";
import { MessageLoadDialog } from "./message-load-dialog";
import { MessageAreaFilter } from "./message-area-filter";
import { MetaReplyControls, type MetaCaseInfo } from "./meta-reply-controls";
import { MetaThreadDialog } from "./meta-thread-dialog";

export type BoardRow = {
  id: string; caseNumber: number; accountId: string; platform: string; socialUsername: string;
  originalMessage: string; whatsappText: string | null; replyText: string | null; createdAt: string;
  createdByName: string | null; createdByEmail: string | null; hasScreenshot: boolean;
  /** Los casos de Meta traen su conversación; los cargados a mano, `null`. */
  status: string; meta: MetaCaseInfo | null;
};

/** Cada cuánto se actualiza sola la bandeja mientras la pestaña está a la vista. */
const AUTO_REFRESH_MS = 120_000;

/**
 * Un diálogo abierto o un botón esperando al servidor (envío, guardado): no se actualiza en el medio.
 * Se ignora lo que está oculto: el menú del celular queda montado como diálogo aunque esté cerrado.
 */
function boardBusy() {
  return Array.from(document.querySelectorAll('[aria-modal="true"], [aria-busy="true"]'))
    .some((element) => !element.closest('[aria-hidden="true"], [inert]'));
}

function searchable(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
}

function SearchField({ query, onChange }: { query: string; onChange: (value: string) => void }) {
  return <label className="block"><span className="sr-only">Buscar mensajes</span><input type="search" className={inputClass} value={query} onChange={(event) => onChange(event.target.value)} placeholder="Buscar mensajes…" aria-label="Buscar mensajes" /></label>;
}

function EditIcon() {
  return <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m16 5 3 3M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z" /></svg>;
}

function DeleteButton({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return <button type="button" className={`${btnGhost} !size-9 !p-0 text-[var(--destructive)]`} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" /></svg>
  </button>;
}

function MessageCard({ row, account, openInitially, canDelete }: { row: BoardRow; account: MessageAccount; openInitially: boolean; canDelete: boolean }) {
  const router = useRouter();
  const [editingMessage, setEditingMessage] = useState(openInitially && !row.meta);
  const [editingReply, setEditingReply] = useState(false);
  const [platform, setPlatform] = useState(row.platform);
  const [username, setUsername] = useState(row.socialUsername);
  const [message, setMessage] = useState(row.originalMessage);
  const [reply, setReply] = useState(row.replyText ?? "");
  const [storedReply, setStoredReply] = useState(row.replyText);
  const [showScreenshot, setShowScreenshot] = useState(false);
  const [showLoad, setShowLoad] = useState(false);
  const [showThread, setShowThread] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<"message" | "reply" | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [replyPhase, setReplyPhase] = useState<null | "ai" | "save">(null);
  const confirmedReply = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!editingMessage) { setPlatform(row.platform); setUsername(row.socialUsername); setMessage(row.originalMessage); }
  }, [editingMessage, row.platform, row.socialUsername, row.originalMessage]);
  useEffect(() => {
    const serverReply = row.replyText?.trim() ? row.replyText : null;
    if (confirmedReply.current !== undefined) {
      if (serverReply !== confirmedReply.current) return;
      confirmedReply.current = undefined;
    }
    setStoredReply(row.replyText);
  }, [row.replyText]);
  useEffect(() => { if (!editingReply) setReply(storedReply ?? ""); }, [editingReply, storedReply]);

  function run(key: string, action: () => Promise<{ ok: true; replyText?: string | null; spellingNotice?: string } | { error: string }>, success: () => void) {
    setBusyAction(key);
    startTransition(async () => {
      try {
        const result = await action();
        if ("error" in result) { setDeleteTarget(null); setNoticeTitle(""); setNotice(result.error); return; }
        if ("replyText" in result) {
          const savedReply = result.replyText?.trim() ? result.replyText : null;
          confirmedReply.current = savedReply;
          setStoredReply(savedReply);
          setReply(savedReply ?? "");
        }
        if (result.spellingNotice) { setNoticeTitle("La respuesta se guardó"); setNotice(result.spellingNotice); }
        else { setNoticeTitle(""); setNotice(""); }
        success(); router.refresh();
      } catch {
        setDeleteTarget(null); setNoticeTitle(""); setNotice("No pudimos completar la acción. Tus datos se conservaron; intentá nuevamente.");
      } finally { setBusyAction(null); }
    });
  }

  async function saveReply() {
    const draft = reply;
    if (!draft.trim() || replyPhase) return;
    setReplyPhase("ai");
    try {
      const prepared = await prepareInlineMessageReplyAction({ id: row.id, replyText: draft });
      if ("error" in prepared) { setNoticeTitle(""); setNotice(prepared.error); return; }
      setReplyPhase("save");
      const saved = await storeInlineMessageReplyAction({ id: row.id, replyText: prepared.replyText });
      if ("error" in saved) { setNoticeTitle(""); setNotice(saved.error); return; }
      const savedReply = saved.replyText?.trim() ? saved.replyText : null;
      confirmedReply.current = savedReply;
      setStoredReply(savedReply);
      setReply(savedReply ?? "");
      if (prepared.spellingNotice) { setNoticeTitle("La respuesta se guardó"); setNotice(prepared.spellingNotice); }
      else { setNoticeTitle(""); setNotice(""); }
      setEditingReply(false);
      router.refresh();
    } catch {
      setNoticeTitle(""); setNotice("No pudimos completar la acción. Tus datos se conservaron; intentá nuevamente.");
    } finally { setReplyPhase(null); }
  }

  const singleWhatsapp = resolveWhatsappDraft(row.whatsappText, buildAreaWhatsappText(account.name, [{ number: row.caseNumber, message: row.originalMessage }]));
  const unchangedMessage = platform === row.platform && username.trim() === row.socialUsername && message.trim() === row.originalMessage;
  const visibleReply = storedReply?.trim() ? storedReply : "";

  return <article id={`mensaje-${row.id}`} className="scroll-mt-6 border-t border-[var(--border)] px-4 py-3 sm:px-5">
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
    <div className="min-w-0">
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
        <button type="button" className="relative inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-3 gap-y-1 border-0 bg-transparent p-0 text-left text-xs font-normal text-[var(--muted)]" aria-haspopup="dialog" aria-expanded={showLoad} onClick={() => setShowLoad(true)}>
          <span className="font-semibold text-[var(--accent)]">M-{row.caseNumber}</span>
          {row.meta && <span className={badgeClass}>Llegó por {row.meta.platform === "INSTAGRAM" ? "Instagram" : "Facebook"}</span>}
          <span className="min-w-0 break-words">{platformLabels[row.platform as MessagePlatform] ?? row.platform} · {row.socialUsername}</span>
          <span className="sr-only">Ver quién la cargó, la fecha y la hora.</span>
        </button>
        {row.hasScreenshot && <button type="button" className="text-[var(--accent)] underline" onClick={() => setShowScreenshot(true)}>Ver captura</button>}
        {row.meta && <button type="button" className="text-[var(--accent)] underline" aria-haspopup="dialog" onClick={() => setShowThread(true)}>Ver conversación</button>}
      </div>
      {!editingMessage && <div className="flex shrink-0 gap-1">
        {!row.meta && <button type="button" className={`${btnGhost} !size-9 !p-0 text-[var(--muted)]`} aria-label={`Editar consulta M-${row.caseNumber}`} title="Editar consulta" onClick={() => setEditingMessage(true)}>
          <EditIcon />
        </button>}
        <MessageCopyButton text={singleWhatsapp} label={`Copiar consulta M-${row.caseNumber}`} iconOnly />
        {canDelete && !row.meta && <DeleteButton label={`Eliminar consulta M-${row.caseNumber}`} disabled={pending} onClick={() => setDeleteTarget("message")} />}
      </div>}
    </div>

    {editingMessage ? <div className="mt-3 grid min-w-0 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
      <fieldset><legend className="text-xs font-medium">Red social</legend><div className="mt-2 flex flex-wrap gap-2">{account.platforms.map((value) =>
        <button key={value} type="button" aria-pressed={platform === value} onClick={() => setPlatform(value)} className={`${platform === value ? btnPrimary : btnSecondary} border border-[var(--border)]`}>{platformLabels[value]}</button>)}</div></fieldset>
      <label className={labelClass}>Usuario o nombre visible<input className={`${inputClass} mt-1`} value={username} onChange={(event) => setUsername(event.target.value)} maxLength={200} /></label>
      <label className={labelClass}>Consulta<textarea autoFocus className={`${textareaClass} mt-1 min-h-28`} value={message} onChange={(event) => setMessage(event.target.value)} maxLength={10000} /></label>
      <div className="flex flex-wrap justify-end gap-2"><button type="button" className={btnSecondary} onClick={() => { setEditingMessage(false); setNotice(""); setNoticeTitle(""); }}>Cancelar</button>
        <button type="button" className={btnPrimary} disabled={pending || !platform || !username.trim() || !message.trim() || unchangedMessage}
          onClick={() => run("message", () => editMessageAction({ id: row.id, accountId: account.id, platform, socialUsername: username, originalMessage: message }), () => setEditingMessage(false))}>
          <PendingLabel pending={pending && busyAction === "message"} idle="Guardar edición" busyLabel="Guardando…" /></button></div>
    </div> : row.meta ? <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">{row.originalMessage}</p>
      : <button type="button" className="mt-2 block w-full text-left text-sm leading-relaxed hover:text-[var(--accent)]"
      aria-label={`Editar mensaje M-${row.caseNumber}`} onClick={() => setEditingMessage(true)}><span className="whitespace-pre-wrap break-words">{row.originalMessage}</span></button>}

    {showScreenshot && row.hasScreenshot && <MessageScreenshotDialog id={row.id} caseNumber={row.caseNumber} onClose={() => setShowScreenshot(false)} onError={(error) => { setShowScreenshot(false); setNoticeTitle(""); setNotice(error); }} />}
    {showThread && row.meta && <MetaThreadDialog conversationId={row.meta.conversationId} caseNumber={row.caseNumber} personName={row.socialUsername} canDelete={canDelete} onClose={() => setShowThread(false)} />}
    {showLoad && <MessageLoadDialog caseNumber={row.caseNumber} details={messageLoadDetails({ createdAt: row.createdAt, createdByName: row.createdByName, createdByEmail: row.createdByEmail, socialUsername: row.socialUsername, arrivedVia: row.meta?.platform ?? null })} onClose={() => setShowLoad(false)} />}

    </div>

    <div className="min-w-0 border-t border-[var(--border)] pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
      {!visibleReply && !editingReply ? <div className="flex justify-end"><button type="button" className={btnSecondary} onClick={() => setEditingReply(true)}>Añadir respuesta</button></div> : visibleReply && !editingReply ? <div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-base font-semibold text-[var(--foreground)]">Respuesta</p>
          <div className="flex shrink-0 gap-1">
            <button type="button" className={`${btnGhost} !size-9 !p-0 text-[var(--muted)]`} aria-label={`Editar respuesta M-${row.caseNumber}`} title="Editar respuesta" onClick={() => setEditingReply(true)}><EditIcon /></button>
            <MessageCopyButton text={visibleReply} label={`Copiar respuesta M-${row.caseNumber}`} iconOnly />
            {canDelete && <DeleteButton label={`Eliminar respuesta M-${row.caseNumber}`} disabled={pending} onClick={() => setDeleteTarget("reply")} />}
          </div>
        </div>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">{visibleReply}</p>
      </div> : <div className="space-y-2">
        <label className={labelClass}>Respuesta<textarea className={`${textareaClass} mt-1 min-h-24`} value={reply} onChange={(event) => setReply(event.target.value)} maxLength={10000} placeholder="Escribí la respuesta acá…" /></label>
        <div className="flex flex-wrap justify-end gap-2">{editingReply && <button type="button" className={btnSecondary} disabled={replyPhase !== null} onClick={() => setEditingReply(false)}>Cancelar</button>}
          <button type="button" className={btnPrimary} disabled={replyPhase !== null || pending || !reply.trim() || reply.trim() === visibleReply.trim()}
            onClick={() => { void saveReply(); }}>
            <PendingLabel pending={replyPhase !== null} idle="Guardar respuesta" busyLabel={replyPhase === "save" ? "Guardando..." : "Workeando..."} /></button></div>
      </div>}
      {row.meta && !editingReply && <MetaReplyControls caseId={row.id} meta={row.meta} status={row.status} replyText={visibleReply || null} />}
    </div>
    </div>
    {canDelete && <ConfirmDeleteDialog
      open={deleteTarget !== null}
      portalContainerId="dashboard-main"
      overlayClassName="absolute inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4 backdrop-blur-[8px]"
      title={deleteTarget === "message" ? `Eliminar consulta M-${row.caseNumber}` : `Eliminar respuesta M-${row.caseNumber}`}
      titleId={`eliminar-mensaje-${row.id}`}
      description={deleteTarget === "message" ? "Se eliminarán la consulta, su respuesta y su captura. Esta acción no se puede deshacer." : "Se eliminará solo la respuesta. La consulta se conservará."}
      pending={pending && busyAction === "delete"}
      error={deleteTarget ? notice : null}
      onClose={() => { if (!pending) { setDeleteTarget(null); setNotice(""); setNoticeTitle(""); } }}
      onConfirm={() => run("delete", () => deleteTarget === "message" ? deleteMessageAction(row.id) : saveInlineMessageReplyAction({ id: row.id, replyText: "" }), () => { setDeleteTarget(null); setEditingReply(false); })}
    />}
    {notice && !deleteTarget && <MessageErrorDialog error={notice} title={noticeTitle || undefined} onClose={() => { setNotice(""); setNoticeTitle(""); }} />}
  </article>;
}

export function MessagesBoard({ accounts, rows, openMessageId, canDelete = false, canConnectMeta = false }: { accounts: MessageAccount[]; rows: BoardRow[]; openMessageId?: string; canDelete?: boolean; canConnectMeta?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [openAccountId, setOpenAccountId] = useState<string | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(openMessageId ?? null);
  const scrolledToId = useRef<string | null>(null);

  useEffect(() => {
    if (openMessageId) document.getElementById(`mensaje-${openMessageId}`)?.scrollIntoView({ block: "center" });
  }, [openMessageId]);
  // Una sola vez por mensaje, cuando su tarjeta ya está: la actualización automática no tiene que mover la pantalla.
  useEffect(() => {
    if (!highlightedId || scrolledToId.current === highlightedId) return;
    const card = document.getElementById(`mensaje-${highlightedId}`);
    if (!card) return;
    card.scrollIntoView({ block: "center", behavior: "smooth" });
    scrolledToId.current = highlightedId;
  }, [highlightedId, rows]);
  // Lo nuevo de Instagram y Facebook aparece sin recargar: al volver a la pestaña y cada 2 minutos mientras se ve.
  useEffect(() => {
    let timer: number | undefined;
    const refresh = () => { if (!boardBusy()) router.refresh(); };
    const start = () => { window.clearInterval(timer); timer = window.setInterval(refresh, AUTO_REFRESH_MS); };
    const onVisibility = () => {
      if (document.visibilityState === "visible") { refresh(); start(); }
      else window.clearInterval(timer);
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [router]);

  const byAccount = useMemo(() => {
    const grouped = new Map<string, BoardRow[]>();
    for (const account of accounts) grouped.set(account.id, []);
    for (const row of rows) grouped.get(row.accountId)?.push(row);
    return grouped;
  }, [accounts, rows]);
  const unansweredCounts = useMemo(() => areaUnansweredCounts(accounts, rows), [accounts, rows]);
  const needle = searchable(deferredQuery.trim());
  const visible = accounts.filter((account) => !selectedAccountId || account.id === selectedAccountId).map((account) => {
    const all = byAccount.get(account.id) ?? [];
    const matched = !needle || searchable(account.name).includes(needle) ? all : all.filter((row) => searchable(`M-${row.caseNumber} ${row.originalMessage} ${row.socialUsername} ${row.createdByName ?? ""} ${row.createdByEmail ?? ""} ${row.replyText ?? ""} ${platformLabels[row.platform as MessagePlatform] ?? row.platform}`).includes(needle));
    return { account, all, matched };
  }).filter(({ account, matched }) => !needle || matched.length > 0 || searchable(account.name).includes(needle));

  return <div className="space-y-5">
    <PageHeader title="Mensajes" middle={<SearchField query={query} onChange={setQuery} />} actions={<>{canConnectMeta && <Link href="/mensajes/conexion" className={btnSecondary}>Conexión con Meta</Link>}<MessageExportButton /></>} />
    <div className="lg:hidden"><SearchField query={query} onChange={setQuery} /></div>
    <MessageAreaFilter accounts={accounts} unansweredByAccount={unansweredCounts.byAccount} totalUnanswered={unansweredCounts.total} selected={selectedAccountId} onSelect={setSelectedAccountId} />
    {visible.length ? <div className="space-y-4">{visible.map(({ account, all, matched }) => {
      const open = openAccountId === account.id;
      const unanswered = all.filter((row) => messageHasNoReply(row.replyText));
      const areaText = buildAreaWhatsappText(account.name, unanswered.map((row) => ({ number: row.caseNumber, message: row.originalMessage })));
      return <section key={account.id} className={`${cardClass} overflow-hidden`} aria-label={account.name}>
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"><h2 className="min-w-0 text-lg font-semibold">{account.name}</h2>
          <button type="button" aria-label={`Agregar mensaje en ${account.name}`} aria-expanded={open} onClick={() => setOpenAccountId(open ? null : account.id)}
            className={`${btnPrimary} !size-12 !p-0 lg:!h-10 lg:!w-auto lg:!px-4`} title="Agregar mensaje"><svg className={`size-7 lg:hidden transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-45" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg><span className="hidden lg:inline">{open ? "Cerrar" : "Agregar"}</span></button></div>
        <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`} aria-hidden={!open} inert={!open}>
          <div className="min-h-0 overflow-hidden px-4 sm:px-5"><div className="pb-4"><InlineMessageForm account={account} onCancel={() => setOpenAccountId(null)} onCreated={(id) => { setOpenAccountId(null); setQuery(""); setHighlightedId(id); router.refresh(); }} /></div></div>
        </div>
        {matched.length ? matched.map((row) => <MessageCard key={row.id} row={row} account={account} openInitially={row.id === openMessageId} canDelete={canDelete} />)
          : <p className="px-4 pb-4 text-sm text-[var(--muted)] sm:px-5">{all.length === 0 ? "Todavía no hay mensajes en esta área." : "No hay mensajes que coincidan con la búsqueda."}</p>}
        {unanswered.length > 0 && <div className="flex justify-end border-t border-[var(--border)] px-4 py-3 sm:px-5">
          <MessageCopyButton text={areaText} label="Copiar consultas" successLabel="Consultas copiadas" /></div>}
      </section>;
    })}</div> : <div className={`${cardClass} p-6 text-center text-sm text-[var(--muted)]`}>No hay mensajes que coincidan con la búsqueda.</div>}

  </div>;
}
