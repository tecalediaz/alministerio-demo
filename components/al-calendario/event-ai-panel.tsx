"use client";
import {calendarFailureEffect} from "@/lib/al-calendario/calendar-failure";
import type {CalendarSelection} from "@/lib/al-calendario/calendar-access";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { chatAlCalendarEventsAction } from "@/app/actions/al-calendar-events-ai";
import { createAlCalendarEventsFromAiAction } from "@/app/actions/al-calendar-events";
import { ButtonSpinner } from "@/components/button-spinner";
import { SuggestLoader } from "@/components/al-calendario/suggest-loader";
import {
  KIND_LABEL,
  KIND_TAG_CLASS,
  type CalendarAiDraft,
} from "@/lib/al-calendario/calendar-kinds";
import { calendarLinkLabel } from "@/lib/al-calendario/event-link";
import { btnGhost, btnPrimary, inputClass } from "@/lib/ui/styles";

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

function IconSend({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M12 20V5" />
      <path d="M5 12 12 5 19 12" />
    </svg>
  );
}

function DraftCard({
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
    <li className="rounded-md border border-[var(--border)]/80 bg-transparent p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-xs ${KIND_TAG_CLASS[draft.kind].selected}`}
          >
            {KIND_LABEL[draft.kind]}
          </span>
          <p className="mt-1.5 text-sm font-medium break-words text-[var(--foreground)]">
            {draft.title}
          </p>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {formatDraftDate(draft.date)}
            {draft.startTime
              ? ` · ${draft.startTime}${draft.endTime ? `–${draft.endTime}` : ""}`
              : ""}
          </p>
          {draft.notes ? (
            <p className="mt-1 text-sm text-[var(--muted)]">{draft.notes}</p>
          ) : null}
          {draft.link ? (
            <a
              href={draft.link}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="mt-1 block max-w-full min-w-0 break-all text-sm text-[var(--accent)] underline-offset-2 hover:underline"
            >
              {calendarLinkLabel(draft.link)}
            </a>
          ) : null}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onAdd}
          className="shrink-0 rounded-md px-2.5 py-1.5 text-sm font-medium text-[var(--accent)] hover:bg-[var(--accent)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/50 disabled:opacity-50"
        >
          {adding ? <ButtonSpinner variant="muted" /> : "Agregar"}
        </button>
      </div>
    </li>
  );
}

export function EventAiPanel({
  selection,blocked,onDenied,
  active,
  contextDate,
  onBack,
  onSaved,
  onBusyChange,
}: {
  onDenied:(message:string)=>void;
  selection:CalendarSelection;blocked:boolean;
  active: boolean;
  contextDate: string;
  onBack: () => void;
  onSaved: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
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
    const t = window.setTimeout(() => inputRef.current?.focus(), 220);
    return () => {
      window.clearTimeout(t);
      reqIdRef.current += 1;
      onBusyChangeRef.current(false);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [active, messages, pending]);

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
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
    setMessages((curr) => [...curr, userMsg]);
    const id = reqIdRef.current;
    setBusy(true);
    setError(null);
    try {
      if(blocked){setBusy(false);setError("Elegí una agenda autorizada.");return;}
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
        if(calendarFailureEffect(r).blockMutations)onDenied(r.error);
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
      setError("No se pudo responder. Recargá la página e intentá de nuevo.");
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
      if(blocked||selection.kind==="all"){setError("Elegí una agenda autorizada.");setAddingKey(null);return;}
      const areaSlug=selection.kind==="area"?selection.areaSlug:null;
      const r = await createAlCalendarEventsFromAiAction(items.map(item=>({...toPayload(item),areaSlug})));
      if (id !== reqIdRef.current) return;
      setAddingKey(null);
      setBusy(false);
      if (r && "error" in r) {
        setError(r.error);
        if(calendarFailureEffect(r).blockMutations)onDenied(r.error);
        return;
      }
      if (key === "all" || items.length === drafts.length) {
        onSaved();
        return;
      }
      const remove = new Set(items);
      setMessages((curr) =>
        curr.map((m) =>
          m.events
            ? { ...m, events: m.events.filter((d) => !remove.has(d)) }
            : m,
        ),
      );
    } catch {
      if (id !== reqIdRef.current) return;
      setAddingKey(null);
      setBusy(false);
      setError("No se pudo agregar. Recargá la página e intentá de nuevo.");
    }
  }

  function onInputKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    e.preventDefault();
    void send();
  }

  const busy = pending||blocked;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <p className="shrink-0 px-4 pt-4 text-xs font-medium tracking-wide text-[var(--muted)] uppercase sm:px-5">
        IA
      </p>
      <div
        className="flex max-h-[min(52dvh,24rem)] min-h-[min(42dvh,18rem)] flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-3 pb-3 sm:px-5"
        role="log"
        aria-live="polite"
        aria-label="Conversación"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={
              msg.role === "user" ? "ml-10 self-end" : "mr-10 self-start"
            }
          >
            <p
              className={
                msg.role === "user"
                  ? "rounded-2xl rounded-br-md bg-[var(--accent)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--accent-fg)]"
                  : "rounded-2xl rounded-bl-md bg-[var(--muted-bg)] px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-[var(--foreground)]"
              }
            >
              {msg.content}
            </p>
            {msg.events && msg.events.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {msg.events.map((draft, idx) => {
                  const key = draftKey(draft, idx);
                  return (
                    <DraftCard
                      key={key}
                      draft={draft}
                      adding={addingKey === key}
                      busy={busy}
                      onAdd={() => void addDrafts([draft], key)}
                    />
                  );
                })}
              </ul>
            ) : null}
          </div>
        ))}
        {pending ? (
          <div className="mr-10 self-start" aria-label="Pensando">
            <div className="inline-flex items-center rounded-2xl rounded-bl-md bg-[var(--muted-bg)] px-3 py-2.5">
              <SuggestLoader />
            </div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {error ? (
        <p
          className="mx-4 mt-1 rounded-md border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)] sm:mx-5"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div className="flex shrink-0 items-end gap-2 px-4 pt-2 sm:px-5">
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
          placeholder="Escribí o pegá el listado…"
          className={`${inputClass} h-auto max-h-[7.5rem] min-h-10 resize-none`}
        />
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void send()}
          aria-label="Enviar"
          className={`${btnPrimary} size-10 shrink-0 px-0`}
        >
          <IconSend className="size-[22px] shrink-0" />
        </button>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 pt-2 sm:px-5">
        <button
          type="button"
          disabled={busy}
          onClick={onBack}
          className={btnGhost}
        >
          Volver
        </button>
        {drafts.length > 0 ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void addDrafts(drafts, "all")}
            className={btnPrimary}
          >
            {addingKey === "all" ? <ButtonSpinner variant="primary" /> : null}
            {drafts.length === 1 ? "Agregar" : "Agregar todos"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
