"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { chatAlCalendarEventsAction } from "@/app/actions/al-calendar-events-ai";
import { createAlCalendarEventsFromAiAction } from "@/app/actions/al-calendar-events";
import { ButtonSpinner } from "@/components/button-spinner";
import { IconArrowLeft, IconSend } from "@/components/ui/icons";
import type { CalendarSelection } from "@/lib/al-calendario/calendar-access";
import { calendarFailureEffect } from "@/lib/al-calendario/calendar-failure";
import {
  KIND_LABEL,
  KIND_TAG_CLASS,
  type CalendarAiDraft,
} from "@/lib/al-calendario/calendar-kinds";
import { calendarLinkLabel } from "@/lib/al-calendario/event-link";

const WELCOME =
  "Contame qué hay que cargar. Podés pegar un listado o ir dato por dato: si falta fecha u horario, te lo pregunto. Si hay un link, pegalo y lo cargo.";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  events?: CalendarAiDraft[];
};

function formatDraftDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function toPayload(d: CalendarAiDraft) {
  return {
    title: d.title,
    description: d.notes.trim() || null,
    link: d.link,
    kind: d.kind,
    startDate: d.date,
    startTime: d.startTime,
    endTime: d.endTime,
  };
}

function draftKey(d: CalendarAiDraft, idx: number) {
  return `${d.date}-${d.title}-${idx}`;
}

function DraftRow({
  draft,
  adding,
  busy,
  onAdd,
}: {
  draft: CalendarAiDraft;
  adding: boolean;
  busy: boolean;
  onAdd: () => void;
}) {
  return (
    <li className="row items-start">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium break-words text-[var(--foreground)]">{draft.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[var(--muted)]">
          <span>
            {formatDraftDate(draft.date)}
            {draft.startTime
              ? ` · ${draft.startTime}${draft.endTime ? `–${draft.endTime}` : ""}`
              : ""}
          </span>
          <span className={`badge ${KIND_TAG_CLASS[draft.kind].selected}`}>
            {KIND_LABEL[draft.kind]}
          </span>
        </p>
        {draft.notes ? (
          <p className="mt-1 text-[13px] break-words text-[var(--muted)]">{draft.notes}</p>
        ) : null}
        {draft.link ? (
          <a
            href={draft.link}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block max-w-full min-w-0 break-all text-[13px] text-[var(--accent-text)] underline-offset-2 hover:underline"
          >
            {calendarLinkLabel(draft.link)}
          </a>
        ) : null}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={onAdd}
        className="btn btn-secondary btn-sm shrink-0"
      >
        {adding ? <ButtonSpinner variant="muted" /> : null}
        Agregar
      </button>
    </li>
  );
}

/**
 * Chat de IA para cargar varios eventos. Devuelve el cuerpo y el pie
 * para mostrarlos dentro del mismo panel del evento (sin apilar diálogos).
 */
export function useEventAiPanel({
  selection,
  blocked,
  onDenied,
  active,
  contextDate,
  onBack,
  onSaved,
  onBusyChange,
}: {
  onDenied: (message: string) => void;
  selection: CalendarSelection;
  blocked: boolean;
  active: boolean;
  contextDate: string;
  onBack: () => void;
  onSaved: () => void;
  onBusyChange: (busy: boolean) => void;
}): { body: ReactNode; footer: ReactNode } {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const reqIdRef = useRef(0);
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "welcome", role: "assistant", content: WELCOME },
  ]);
  const [pending, setPending] = useState(false);
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onBusyChangeRef = useRef(onBusyChange);
  onBusyChangeRef.current = onBusyChange;

  const drafts = messages.findLast((m) => (m.events?.length ?? 0) > 0)?.events ?? [];

  useEffect(() => {
    if (!active) {
      reqIdRef.current += 1;
      setPending(false);
      setAddingKey(null);
      onBusyChangeRef.current(false);
      return;
    }
    reqIdRef.current += 1;
    setText("");
    setMessages([{ id: "welcome", role: "assistant", content: WELCOME }]);
    setPending(false);
    setAddingKey(null);
    setError(null);
    onBusyChangeRef.current(false);
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      window.clearTimeout(t);
      reqIdRef.current += 1;
      onBusyChangeRef.current(false);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [active, messages, pending, error]);

  function setBusy(next: boolean) {
    setPending(next);
    onBusyChange(next);
  }

  function resizeInput() {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }

  async function send() {
    const value = text.trim();
    if (!value || pending) return;
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: value,
    };
    const history = [...messages, userMsg].filter((m) => m.id !== "welcome");
    setText("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setMessages((curr) => [...curr, userMsg]);
    const id = reqIdRef.current;
    setBusy(true);
    setError(null);
    try {
      if (blocked) {
        setBusy(false);
        setError("Elegí una agenda autorizada.");
        return;
      }
      const r = await chatAlCalendarEventsAction({
        selection,
        contextDate,
        messages: history.map((m) => ({
          role: m.role,
          content: m.content,
          events: m.events,
        })),
      });
      if (id !== reqIdRef.current) return;
      setBusy(false);
      if (r && "error" in r) {
        setError(r.error);
        if (calendarFailureEffect(r).blockMutations) onDenied(r.error);
        return;
      }
      setMessages((curr) => [
        ...curr,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: r.reply,
          events: r.events,
        },
      ]);
    } catch {
      if (id !== reqIdRef.current) return;
      setBusy(false);
      setError("No se pudo responder. Recargá la página y probá de nuevo.");
    }
  }

  async function addDrafts(items: CalendarAiDraft[], key: string) {
    if (items.length === 0) {
      setError("No hay eventos para agregar.");
      return;
    }
    const id = reqIdRef.current;
    setAddingKey(key);
    setBusy(true);
    setError(null);
    try {
      if (blocked || selection.kind === "all") {
        setError("Elegí una agenda autorizada.");
        setAddingKey(null);
        setBusy(false);
        return;
      }
      const areaSlug = selection.kind === "area" ? selection.areaSlug : null;
      const r = await createAlCalendarEventsFromAiAction(
        items.map((item) => ({ ...toPayload(item), areaSlug })),
      );
      if (id !== reqIdRef.current) return;
      setAddingKey(null);
      setBusy(false);
      if (r && "error" in r) {
        setError(r.error);
        if (calendarFailureEffect(r).blockMutations) onDenied(r.error);
        return;
      }
      if (key === "all" || items.length === drafts.length) {
        onSaved();
        return;
      }
      const remove = new Set(items);
      setMessages((curr) =>
        curr.map((m) =>
          m.events ? { ...m, events: m.events.filter((d) => !remove.has(d)) } : m,
        ),
      );
    } catch {
      if (id !== reqIdRef.current) return;
      setAddingKey(null);
      setBusy(false);
      setError("No se pudo agregar. Recargá la página y probá de nuevo.");
    }
  }

  function onInputKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    e.preventDefault();
    void send();
  }

  const busy = pending || blocked;

  const body = (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={onBack}
        className="back-link self-start disabled:opacity-50"
      >
        <IconArrowLeft size={14} />
        Volver al formulario
      </button>
      <div
        className="flex flex-col gap-3"
        role="log"
        aria-live="polite"
        aria-label="Conversación"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={msg.role === "user" ? "ml-8 self-end" : "mr-8 self-start"}
          >
            <p
              className={`rounded-lg px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-[var(--accent-bg)] text-[var(--foreground)]"
                  : "bg-[var(--muted-bg)] text-[var(--foreground)]"
              }`}
            >
              {msg.content}
            </p>
          </div>
        ))}
        {pending && addingKey === null ? (
          <p className="flex items-center gap-2 self-start text-[13px] text-[var(--muted)]">
            <ButtonSpinner variant="muted" />
            Pensando…
          </p>
        ) : null}
      </div>
      {drafts.length > 0 ? (
        <section aria-label="Eventos para agregar">
          <h3 className="mb-1.5 text-[13px] font-medium text-[var(--foreground)]">
            {drafts.length === 1 ? "1 evento para agregar" : `${drafts.length} eventos para agregar`}
          </h3>
          <ul className="card row-list">
            {drafts.map((draft, idx) => {
              const key = draftKey(draft, idx);
              return (
                <DraftRow
                  key={key}
                  draft={draft}
                  adding={addingKey === key}
                  busy={busy}
                  onAdd={() => void addDrafts([draft], key)}
                />
              );
            })}
          </ul>
        </section>
      ) : null}
      {blocked && !error ? (
        <p className="field-help">
          Para usar la IA elegí primero una agenda en el formulario.
        </p>
      ) : null}
      {error ? (
        <p className="banner banner-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div ref={bottomRef} />
    </div>
  );

  const footer = (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-end gap-2">
        <label className="sr-only" htmlFor="cal-ai-chat-input">
          Mensaje
        </label>
        <textarea
          id="cal-ai-chat-input"
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            resizeInput();
          }}
          onKeyDown={onInputKeyDown}
          rows={1}
          maxLength={40_000}
          disabled={busy}
          placeholder="Escribí o pegá el listado"
          className="textarea max-h-[7.5rem] min-h-[var(--control-h)] flex-1 resize-none"
        />
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void send()}
          className={`btn shrink-0 ${drafts.length > 0 ? "btn-secondary" : "btn-primary"}`}
        >
          <IconSend />
          Enviar
        </button>
      </div>
      {drafts.length > 1 ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void addDrafts(drafts, "all")}
          className="btn btn-primary"
        >
          {addingKey === "all" ? <ButtonSpinner variant="primary" /> : null}
          Agregar todos ({drafts.length})
        </button>
      ) : null}
    </div>
  );

  return { body, footer };
}
