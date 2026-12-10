"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { assignMessageAction, markMessageRespondedAction, markMessagesSentAction, saveMessageResponseAction, saveMessageWhatsappDraftAction } from "@/app/actions/messages";
import { ButtonSpinner, PendingLabel } from "@/components/button-spinner";
import { Select } from "@/components/select";
import { buildAreaWhatsappText, resolveWhatsappDraft } from "@/lib/messages/workflow";
import { badgeClass, btnPrimary, btnSecondary, cardClass, labelClass, textareaClass } from "@/lib/ui/styles";

const statusLabels: Record<string, string> = { new: "Pendiente", sent_to_area: "Pendiente", ready_to_reply: "Respuesta lista", responded: "Respondida" };
const platformLabels: Record<string, string> = { INSTAGRAM: "Instagram", FACEBOOK: "Facebook", X: "X", TIKTOK: "TikTok" };
const eventLabels: Record<string, string> = { created: "Consulta cargada", sent_to_area: "Enviada al área", ready_to_reply: "Respuesta guardada", reply_updated: "Respuesta corregida", responded: "Respondida en la red", assigned: "Responsable cambiado", whatsapp_draft_updated: "Texto para WhatsApp editado" };
type Case = { id: string; caseNumber: number; accountId: string; platform: string; socialUsername: string; areaSlug: string; originalMessage: string; whatsappText: string | null; assignedToUserId: string | null; status: string; officialInfo: string | null; replyText: string | null; createdAt: string; updatedAt: string; createdByUserId: string | null };
type Event = { id: string; eventType: string; detail: string | null; createdAt: string; actorName: string | null };

export function MessageDetail({ record, people }: { record: { case: Case; accountName: string; events: Event[]; hasScreenshot: boolean }; people: { id: string; displayName: string | null; email: string }[] }) {
  const router = useRouter();
  const row = record.case;
  const generatedWhatsapp = buildAreaWhatsappText(record.accountName, [{ number: row.caseNumber, message: row.originalMessage }]);
  const savedWhatsapp = resolveWhatsappDraft(row.whatsappText, generatedWhatsapp);
  const [whatsappText, setWhatsappText] = useState(savedWhatsapp);
  const [editingWhatsapp, setEditingWhatsapp] = useState(false);
  const [reply, setReply] = useState(row.replyText ?? "");
  const [notice, setNotice] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(key: string, action: () => Promise<{ ok: true } | { error: string }>, success: string, onSuccess?: () => void) {
    setBusyAction(key);
    startTransition(async () => {
      try {
        const result = await action();
        setNotice("error" in result ? result.error : success);
        if ("ok" in result) { onSuccess?.(); router.refresh(); }
      } finally { setBusyAction(null); }
    });
  }

  async function copy(text: string, success: string) {
    try { await navigator.clipboard.writeText(text); setNotice(success); }
    catch { setNotice("No se pudo copiar automáticamente. Seleccioná el texto de la pantalla."); }
  }

  return <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]">
    <div className="min-w-0 space-y-5">
      <section className={`${cardClass} space-y-4 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Consulta original</h2><span className={badgeClass}>{statusLabels[row.status] ?? row.status}</span></div>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{row.originalMessage}</p>
        <dl className="grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-4 text-sm md:grid-cols-4">
          <div><dt className="text-xs text-[var(--muted)]">Cuenta</dt><dd>{record.accountName}</dd></div>
          <div><dt className="text-xs text-[var(--muted)]">Red social</dt><dd>{platformLabels[row.platform] ?? row.platform}</dd></div>
          <div><dt className="text-xs text-[var(--muted)]">Usuario</dt><dd className="break-all">{row.socialUsername}</dd></div>
          <div><dt className="text-xs text-[var(--muted)]">Cargada</dt><dd>{new Date(row.createdAt).toLocaleString("es-AR")}</dd></div>
        </dl>
        {record.hasScreenshot && <div className="flex flex-wrap gap-2"><a href={`/api/mensajes/${row.id}/captura`} target="_blank" rel="noopener noreferrer" className={btnSecondary}>Ver captura</a><a href={`/api/mensajes/${row.id}/captura?descargar=1`} className={btnSecondary}>Descargar captura</a></div>}
      </section>

      {row.status === "new" && <section className={`${cardClass} space-y-4 p-5`}>
        <h2 className="text-lg font-semibold">Para el funcionario</h2>
        <div className="relative rounded-2xl border border-[var(--border)] bg-[var(--background)]">
          {editingWhatsapp ? <>
            <textarea autoFocus value={whatsappText} onChange={(event) => setWhatsappText(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") { setWhatsappText(savedWhatsapp); setEditingWhatsapp(false); } }} maxLength={10000} aria-label="Editar texto para WhatsApp" rows={Math.max(6, whatsappText.split("\n").length + 1)} className="block min-h-44 w-full resize-y rounded-2xl bg-transparent p-4 pb-16 text-sm leading-relaxed outline-none" />
            <button type="button" aria-label="Guardar texto para WhatsApp" title="Guardar texto" disabled={pending || !whatsappText.trim()} onClick={() => run("whatsapp", () => saveMessageWhatsappDraftAction({ id: row.id, text: whatsappText }), "Texto para WhatsApp guardado.", () => setEditingWhatsapp(false))} className="ui-btn absolute bottom-3 right-3 flex size-10 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] disabled:opacity-50">
              {pending && busyAction === "whatsapp" ? <ButtonSpinner /> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-5"><path d="m5 12 4 4L19 6" /></svg>}
            </button>
          </> : <button type="button" onClick={() => setEditingWhatsapp(true)} aria-label="Editar texto para WhatsApp" className="block w-full whitespace-pre-wrap break-words p-4 text-left text-sm leading-relaxed">{whatsappText}</button>}
        </div>
        <div className="flex flex-wrap justify-end gap-2"><button type="button" className={btnSecondary} disabled={editingWhatsapp} onClick={() => copy(whatsappText, "Texto copiado para WhatsApp.")}>Copiar texto</button>
          <button type="button" className={btnPrimary} disabled={pending || editingWhatsapp} onClick={() => run("sent", () => markMessagesSentAction([row.id], row.areaSlug), "Consulta marcada como enviada al funcionario.")}><PendingLabel pending={pending && busyAction === "sent"} idle="Ya la envié" busyLabel="Guardando…" /></button></div>
      </section>}

      <section className={`${cardClass} space-y-4 p-5`}>
        <h2 className="text-lg font-semibold">Respuesta</h2>
        {row.status === "responded" ? <><p className="whitespace-pre-wrap break-words text-sm">{row.replyText}</p><div className="flex justify-end"><button type="button" className={btnSecondary} onClick={() => copy(row.replyText ?? "", "Respuesta copiada.")}>Copiar respuesta</button></div></> : <>
          <label className={labelClass}>Respuesta para la persona<textarea className={`${textareaClass} mt-1 min-h-32`} value={reply} onChange={(event) => setReply(event.target.value)} maxLength={10000} placeholder="Escribí la respuesta para copiarla en la red…" /></label>
          {row.officialInfo && <details className="text-sm"><summary className="cursor-pointer font-medium">Ver información recibida</summary><p className="mt-2 whitespace-pre-wrap text-[var(--muted)]">{row.officialInfo}</p></details>}
          <div className="flex flex-wrap justify-end gap-2">
            {row.status === "ready_to_reply" && <button type="button" className={btnSecondary} onClick={() => copy(row.replyText ?? "", "Respuesta copiada.")}>Copiar respuesta</button>}
            <button type="button" className={btnPrimary} disabled={pending || !reply.trim() || reply.trim() === (row.replyText ?? "").trim()} onClick={() => run("reply", () => saveMessageResponseAction({ id: row.id, replyText: reply }), "Respuesta guardada.")}><PendingLabel pending={pending && busyAction === "reply"} idle="Guardar respuesta" busyLabel="Guardando…" /></button>
            {row.status === "ready_to_reply" && <button type="button" className={btnSecondary} disabled={pending || reply.trim() !== (row.replyText ?? "").trim()} onClick={() => run("responded", () => markMessageRespondedAction(row.id), "Consulta marcada como respondida.")}><PendingLabel pending={pending && busyAction === "responded"} idle="Ya respondí" busyLabel="Guardando…" variant="muted" /></button>}
          </div>
        </>}
      </section>
      {notice && <p role="status" className="text-sm text-[var(--muted)]">{notice}</p>}
    </div>

    <aside className="min-w-0 space-y-5"><section className={`${cardClass} space-y-4 p-5`}><h2 className="text-lg font-semibold">Organización</h2>
      <p className="text-sm text-[var(--muted)]">Área: {record.accountName}</p>
      <div><label className={labelClass}>Responsable dentro de Comunicación {pending && busyAction === "assign" && <ButtonSpinner variant="muted" />}</label><Select value={row.assignedToUserId ?? ""} disabled={pending} options={[{ value: "", label: "Sin asignar" }, ...people.map((person) => ({ value: person.id, label: person.displayName?.trim() || person.email }))]} onChange={(value) => run("assign", () => assignMessageAction(row.id, value || null), "Responsable actualizado.")} aria-label="Responsable" /></div>
      </section>
      <section className={`${cardClass} p-5`}><h2 className="text-lg font-semibold">Historial</h2><ol className="mt-4 space-y-4 border-l border-[var(--border)] pl-4">{record.events.map((event) => <li key={event.id} className="text-sm"><p className="font-medium">{eventLabels[event.eventType] ?? event.eventType}</p><p className="text-xs text-[var(--muted)]">{event.actorName || "Equipo"} · {new Date(event.createdAt).toLocaleString("es-AR")}</p></li>)}</ol></section>
    </aside>
  </div>;
}
