"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { assignMessageAction, deleteMessageAction, editMessageAction, markMessageRespondedAction, prepareInlineMessageReplyAction, saveInlineMessageReplyAction, storeInlineMessageReplyAction } from "@/app/actions/messages";
import { PendingLabel } from "@/components/button-spinner";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Select } from "@/components/select";
import { Dialog } from "@/components/ui/dialog";
import { IconCheck, IconClock, IconEdit, IconImage, IconMessage, IconSend, IconTrash, IconUser } from "@/components/ui/icons";
import { MoreMenu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { useUnsavedGuard } from "@/components/use-unsaved-guard";
import type { BoardRow, MessageUser } from "@/lib/messages/board-row";
import { CASE_STATE_LABELS, canMarkCaseSent, messageCaseState, type CaseState } from "@/lib/messages/case-state";
import { messageLoadDetails, MESSAGE_LOAD_TIME_ZONE } from "@/lib/messages/load-details";
import { buildAreaWhatsappText, resolveWhatsappDraft, type MessagePlatform } from "@/lib/messages/workflow";
import { instagramWindow, instagramWindowText } from "@/lib/meta/cases";
import { PlatformPicker, platformLabels, type MessageAccount } from "./inline-message-form";
import { MessageCopyButton } from "./message-copy-button";
import { MessageErrorDialog } from "./message-error-dialog";
import { MessageLoadDialog } from "./message-load-dialog";
import { MessageScreenshotDialog } from "./message-screenshot-dialog";
import { MetaReplyControls } from "./meta-reply-controls";
import { MetaThreadDialog } from "./meta-thread-dialog";
import { useMinuteNow } from "./use-minute-now";

export type { BoardRow } from "@/lib/messages/board-row";

const GENERIC_ERROR = "No pudimos completar la acción. Tus datos se conservaron; intentá nuevamente.";

const STATE_BADGE: Record<CaseState, string> = { unanswered: "badge-warning", ready: "badge-accent", sent: "badge-success" };

const derivedFormat = new Intl.DateTimeFormat("es-AR", { timeZone: MESSAGE_LOAD_TIME_ZONE, day: "2-digit", month: "2-digit" });

function derivedLabel(iso: string | null): string {
  if (!iso) return "Derivada";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "Derivada" : `Derivada ${derivedFormat.format(date)}`;
}

type ActionResult = { ok: true; replyText?: string | null; spellingNotice?: string } | { error: string };

export function MessageCard({ row, account, openInitially, canDelete, people, currentUserId }: {
  row: BoardRow; account: MessageAccount; openInitially: boolean; canDelete: boolean; people: MessageUser[]; currentUserId: string;
}) {
  const toast = useToast();
  const fieldId = useId();
  const manual = !row.meta;
  const now = useMinuteNow();
  const [editingMessage, setEditingMessage] = useState(false);
  const [editingReply, setEditingReply] = useState(false);
  const [platform, setPlatform] = useState(row.platform);
  const [username, setUsername] = useState(row.socialUsername);
  const [message, setMessage] = useState(row.originalMessage);
  const [reply, setReply] = useState(row.replyText ?? "");
  const [storedReply, setStoredReply] = useState(row.replyText);
  const [showScreenshot, setShowScreenshot] = useState(false);
  const [showLoad, setShowLoad] = useState(false);
  const [showThread, setShowThread] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [assignee, setAssignee] = useState(row.assignedToUserId ?? "");
  const [editError, setEditError] = useState("");
  const [replyError, setReplyError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [assignError, setAssignError] = useState("");
  const [spellingNotice, setSpellingNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<"message" | "reply" | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [replyPhase, setReplyPhase] = useState<null | "ai" | "save">(null);
  const confirmedReply = useRef<string | null | undefined>(undefined);

  // `?abrir=id`: un caso cargado a mano se abre directo en edición.
  useEffect(() => { if (openInitially && manual) setEditingMessage(true); }, [openInitially, manual]);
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
  useEffect(() => { if (!assigning) setAssignee(row.assignedToUserId ?? ""); }, [assigning, row.assignedToUserId]);

  const visibleReply = storedReply?.trim() ? storedReply : "";
  const unchangedMessage = platform === row.platform && username.trim() === row.socialUsername && message.trim() === row.originalMessage;
  // Un solo aviso por tarjeta: la respuesta en edición o la consulta en edición.
  const replyDirty = editingReply && reply.trim() !== visibleReply.trim();
  const messageDirty = editingMessage && !unchangedMessage;
  const { guard, dialog: unsavedDialog } = useUnsavedGuard(replyDirty || messageDirty);

  function applySavedReply(value: string | null | undefined) {
    const savedReply = value?.trim() ? value : null;
    confirmedReply.current = savedReply;
    setStoredReply(savedReply);
    setReply(savedReply ?? "");
  }

  // Las acciones revalidan /mensajes en el servidor: la bandeja se actualiza sin otra recarga.
  function run(key: string, action: () => Promise<ActionResult>, onError: (error: string) => void, success: () => void) {
    setBusyAction(key);
    startTransition(async () => {
      try {
        const result = await action();
        if ("error" in result) { onError(result.error); return; }
        if ("replyText" in result) applySavedReply(result.replyText);
        success();
      } catch {
        onError(GENERIC_ERROR);
      } finally { setBusyAction(null); }
    });
  }

  async function saveReply() {
    const draft = reply;
    if (!draft.trim() || replyPhase) return;
    setReplyError("");
    setReplyPhase("ai");
    try {
      const prepared = await prepareInlineMessageReplyAction({ id: row.id, replyText: draft });
      if ("error" in prepared) { setReplyError(prepared.error); return; }
      setReplyPhase("save");
      const saved = await storeInlineMessageReplyAction({ id: row.id, replyText: prepared.replyText });
      if ("error" in saved) { setReplyError(saved.error); return; }
      applySavedReply(saved.replyText);
      if (prepared.spellingNotice) setSpellingNotice(prepared.spellingNotice);
      else toast.success("Respuesta guardada");
      setEditingReply(false);
    } catch {
      setReplyError(GENERIC_ERROR);
    } finally { setReplyPhase(null); }
  }

  function closeEdit() {
    if (pending) return;
    guard(() => { setEditingMessage(false); setEditError(""); });
  }

  function cancelReply() {
    guard(() => { setEditingReply(false); setReplyError(""); });
  }

  function closeDelete() {
    if (pending) return;
    setDeleteTarget(null);
    setDeleteError("");
  }

  function closeAssign() {
    if (pending) return;
    setAssigning(false);
    setAssignError("");
  }

  function assign(userId: string | null, done: () => void) {
    setAssignError("");
    run("assign", () => assignMessageAction(row.id, userId), (error) => { if (assigning) setAssignError(error); else toast.error(error); }, () => {
      toast.success(userId ? userId === currentUserId ? "Caso asignado a vos" : "Responsable asignado" : "Caso sin responsable");
      done();
    });
  }

  const state = messageCaseState({ status: row.status, replyText: visibleReply });
  const metaPlatform = row.meta?.platform ?? null;
  const igWindow = metaPlatform === "INSTAGRAM" && now !== null && row.meta?.lastInboundAt ? instagramWindow(new Date(row.meta.lastInboundAt), new Date(now)) : null;
  const markable = canMarkCaseSent({ state, metaPlatform, instagramWindowOpen: now === null || (igWindow?.open ?? false) });
  // Lo enviado por Instagram o Facebook ya está en la conversación: no se reescribe acá.
  const replyEditable = !(state === "sent" && row.meta);
  const singleWhatsapp = resolveWhatsappDraft(row.whatsappText, buildAreaWhatsappText(account.name, [{ number: row.caseNumber, message: row.originalMessage }]));
  const savingMessage = pending && busyAction === "message";
  const caseLabel = `M-${row.caseNumber}`;
  const owner = row.assignedToUserId ? people.find((person) => person.id === row.assignedToUserId) : undefined;
  const ownerName = row.assignedToUserId === currentUserId ? "Vos" : owner?.name ?? (row.assignedToUserId ? "Otra persona" : null);
  const assigneeOptions = [{ value: "", label: "Sin responsable" }, ...people.map((person) => ({ value: person.id, label: person.id === currentUserId ? `${person.name} (vos)` : person.name }))];

  return <article id={`mensaje-${row.id}`} className="scroll-mt-4 px-3 py-3 sm:px-4">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-[13px] font-semibold tabular-nums">{caseLabel}</span>
      <span className={`badge ${STATE_BADGE[state]}`}>{CASE_STATE_LABELS[state]}</span>
      {state === "unanswered" && row.status === "sent_to_area" && <span className="badge" title="Se copió para derivar al área">{derivedLabel(row.derivedAt)}</span>}
      {row.meta && <span className="badge">Llegó por {row.meta.platform === "INSTAGRAM" ? "Instagram" : "Facebook"}</span>}
      <span className="min-w-0 break-words text-[13px] text-[var(--muted)]">{platformLabels[row.platform as MessagePlatform] ?? row.platform} · {row.socialUsername}</span>
      {ownerName && <span className="inline-flex items-center gap-1 text-[13px] text-[var(--muted)]" title="Responsable"><IconUser size={14} />{ownerName}</span>}
      {igWindow && state !== "sent" && <span className={`inline-flex items-center gap-1 text-[13px] tabular-nums ${igWindow.urgent ? "font-medium text-[var(--warning)]" : "text-[var(--muted)]"}`}
        title="Instagram deja responder hasta 24 h después del último mensaje de la persona">
        <IconClock size={14} />{instagramWindowText(igWindow)}
      </span>}
    </div>

    <p className="mt-1.5 max-w-[80ch] whitespace-pre-wrap break-words text-sm leading-relaxed">{row.originalMessage}</p>

    {editingReply || visibleReply ? <div className="mt-2.5 border-l-2 border-[var(--border)] pl-3">
      {editingReply ? <div className="max-w-[80ch]">
        <label htmlFor={`${fieldId}-reply`} className="field-label">Respuesta</label>
        <textarea id={`${fieldId}-reply`} autoFocus className="textarea min-h-24" value={reply} onChange={(event) => setReply(event.target.value)} maxLength={10000} placeholder="Escribí la respuesta acá…" aria-invalid={replyError ? true : undefined} />
        {replyError ? <p role="alert" className="field-error">{replyError}</p>
          : <p className="field-help">Al guardar, la IA revisa la ortografía. Guardar no la envía.</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary btn-sm" disabled={replyPhase !== null || pending || !reply.trim() || reply.trim() === visibleReply.trim()} onClick={() => { void saveReply(); }}>
            <PendingLabel pending={replyPhase !== null} idle="Guardar respuesta" busyLabel={replyPhase === "save" ? "Guardando…" : "Revisando ortografía…"} />
          </button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={replyPhase !== null} onClick={cancelReply}>Cancelar</button>
        </div>
      </div> : <>
        <div className="flex items-center gap-1">
          <p className="text-xs font-medium text-[var(--muted)]">Respuesta</p>
          <MessageCopyButton text={visibleReply} label={`Copiar respuesta ${caseLabel}`} successLabel="Respuesta copiada" iconOnly small />
        </div>
        <p className="max-w-[80ch] whitespace-pre-wrap break-words text-sm leading-relaxed">{visibleReply}</p>
      </>}
    </div> : null}

    {row.meta && !editingReply && state !== "sent" && <MetaReplyControls caseId={row.id} meta={row.meta} status={row.status} replyText={visibleReply || null} />}

    {!editingReply && <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      {replyEditable && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingReply(true)}>
        {visibleReply ? <IconEdit /> : <IconSend />}
        {visibleReply ? <><span className="label-long">Editar respuesta</span><span className="label-short">Editar</span></> : "Responder"}
      </button>}
      {markable && <button type="button" className="btn btn-secondary btn-sm" disabled={pending}
        title="Cuando ya la mandaste por la red"
        onClick={() => run("sent", () => markMessageRespondedAction(row.id), (error) => toast.error(error), () => toast.success(`${caseLabel} marcada como enviada`))}>
        {!(pending && busyAction === "sent") && <IconCheck />}
        <PendingLabel pending={pending && busyAction === "sent"} idle={<><span className="label-long">Marcar como enviada</span><span className="label-short">Enviada</span></>} busyLabel="Guardando…" variant="muted" />
      </button>}
      <MessageCopyButton text={singleWhatsapp} label="Copiar consulta" shortLabel="Copiar" successLabel="Copiada" small />
      <MoreMenu
        label="Más"
        ariaLabel={`Más acciones de ${caseLabel}`}
        className="btn btn-ghost btn-sm"
        actions={[
          row.assignedToUserId !== currentUserId && people.some((person) => person.id === currentUserId) && { label: "Tomar el caso", icon: <IconUser />, disabled: pending, onSelect: () => assign(currentUserId, () => undefined) },
          { label: "Cambiar responsable", icon: <IconUser />, disabled: pending, onSelect: () => { setAssignError(""); setAssigning(true); } },
          manual && { label: "Editar consulta", icon: <IconEdit />, onSelect: () => setEditingMessage(true) },
          row.hasScreenshot && { label: "Ver captura", icon: <IconImage />, onSelect: () => setShowScreenshot(true) },
          row.meta && { label: "Ver conversación", icon: <IconMessage />, onSelect: () => setShowThread(true) },
          { label: "Quién la cargó", icon: <IconUser />, onSelect: () => setShowLoad(true) },
          canDelete && visibleReply ? { label: "Eliminar respuesta", icon: <IconTrash />, danger: true, disabled: pending, onSelect: () => { setDeleteError(""); setDeleteTarget("reply"); } } : null,
          canDelete && manual && { label: "Eliminar consulta", icon: <IconTrash />, danger: true, disabled: pending, onSelect: () => { setDeleteError(""); setDeleteTarget("message"); } },
        ]}
      />
    </div>}

    {manual && <Dialog
      open={editingMessage}
      variant="panel"
      onClose={closeEdit}
      busy={savingMessage}
      title={`Editar consulta ${caseLabel}`}
      description={account.name}
      initialFocus="textarea"
      footer={<>
        <button type="button" className="btn btn-secondary" disabled={savingMessage} onClick={closeEdit}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={pending || !platform || !username.trim() || !message.trim() || unchangedMessage}
          onClick={() => { setEditError(""); run("message", () => editMessageAction({ id: row.id, accountId: account.id, platform, socialUsername: username, originalMessage: message }), setEditError, () => { setEditingMessage(false); toast.success("Consulta guardada"); }); }}>
          <PendingLabel pending={savingMessage} idle="Guardar cambios" busyLabel="Guardando…" />
        </button>
      </>}
    >
      <div className="grid gap-4">
        {editError && <p role="alert" className="banner banner-danger">{editError}</p>}
        <PlatformPicker platforms={account.platforms} value={platform} onChange={setPlatform} />
        <div>
          <label htmlFor={`${fieldId}-user`} className="field-label">Usuario o nombre visible</label>
          <input id={`${fieldId}-user`} className="input" value={username} onChange={(event) => setUsername(event.target.value)} maxLength={200} />
        </div>
        <div>
          <label htmlFor={`${fieldId}-message`} className="field-label">Consulta</label>
          <textarea id={`${fieldId}-message`} className="textarea min-h-40" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={10000} />
        </div>
      </div>
      {unsavedDialog}
    </Dialog>}
    {!editingMessage && unsavedDialog}

    <Dialog
      open={assigning}
      onClose={closeAssign}
      busy={pending && busyAction === "assign"}
      title={`Responsable de ${caseLabel}`}
      description="Quién se ocupa de responder esta consulta."
      footer={<>
        <button type="button" className="btn btn-secondary" disabled={pending && busyAction === "assign"} onClick={closeAssign}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={pending || assignee === (row.assignedToUserId ?? "")}
          onClick={() => assign(assignee || null, () => setAssigning(false))}>
          <PendingLabel pending={pending && busyAction === "assign"} idle="Guardar" busyLabel="Guardando…" />
        </button>
      </>}
    >
      <div className="grid gap-2">
        {assignError && <p role="alert" className="banner banner-danger">{assignError}</p>}
        <label htmlFor={`${fieldId}-owner`} className="field-label">Responsable</label>
        <Select id={`${fieldId}-owner`} options={assigneeOptions} value={assignee} onChange={setAssignee} aria-label="Responsable" />
      </div>
    </Dialog>

    {showScreenshot && row.hasScreenshot && <MessageScreenshotDialog id={row.id} caseNumber={row.caseNumber} onClose={() => setShowScreenshot(false)} />}
    {showThread && row.meta && <MetaThreadDialog conversationId={row.meta.conversationId} caseNumber={row.caseNumber} personName={row.socialUsername} canDelete={canDelete} onClose={() => setShowThread(false)} />}
    {showLoad && <MessageLoadDialog caseNumber={row.caseNumber} details={messageLoadDetails({ createdAt: row.createdAt, createdByName: row.createdByName, createdByEmail: row.createdByEmail, socialUsername: row.socialUsername, arrivedVia: row.meta?.platform ?? null })} onClose={() => setShowLoad(false)} />}
    {canDelete && <ConfirmDeleteDialog
      open={deleteTarget !== null}
      title={deleteTarget === "message" ? `Eliminar consulta ${caseLabel}` : `Eliminar respuesta ${caseLabel}`}
      titleId={`eliminar-mensaje-${row.id}`}
      description={deleteTarget === "message" ? "Se eliminarán la consulta, su respuesta y su captura. Esta acción no se puede deshacer."
        : state === "sent" ? "Se eliminará solo el texto guardado. El caso sigue como enviado: no vuelve a pendientes."
        : "Se eliminará solo la respuesta. La consulta se conservará."}
      pending={pending && busyAction === "delete"}
      error={deleteError || null}
      onClose={closeDelete}
      onConfirm={() => { setDeleteError(""); run("delete", () => deleteTarget === "message" ? deleteMessageAction(row.id) : saveInlineMessageReplyAction({ id: row.id, replyText: "" }), setDeleteError, () => { toast.success(deleteTarget === "message" ? "Consulta eliminada" : "Respuesta eliminada"); setDeleteTarget(null); setEditingReply(false); }); }}
    />}
    {spellingNotice && <MessageErrorDialog title="La respuesta se guardó" error={spellingNotice} onClose={() => setSpellingNotice("")} />}
  </article>;
}
