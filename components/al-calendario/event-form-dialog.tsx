"use client";
import {calendarFailureEffect} from "@/lib/al-calendario/calendar-failure";
import type {CalendarSelection} from '@/lib/al-calendario/calendar-access';
import {CalendarTargetSelector,type CalendarAreaOption} from './calendar-area-filter';

import { useEffect, useRef, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  createAlCalendarEventAction,
  updateAlCalendarEventAction,
} from "@/app/actions/al-calendar-events";
import { suggestAlCalendarEventAction } from "@/app/actions/al-calendar-suggest";
import { ButtonSpinner } from "@/components/button-spinner";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import type { CalendarAiSuggestion } from "@/lib/al-calendario/calendar-kinds";
import { DatePicker, TimePicker } from "@/components/datetime-pickers";
import { EventAiPanel } from "@/components/al-calendario/event-ai-panel";
import { SuggestLoader } from "@/components/al-calendario/suggest-loader";
import { handleFocusTrap } from "@/lib/focus-trap";
import { CALENDAR_TZ } from "@/lib/al-calendario/dates";
import { useCalDialogPresence } from "@/components/al-calendario/use-cal-dialog-presence";
import { calendarLinkLabel } from "@/lib/al-calendario/event-link";
import { btnGhost, btnPrimary } from "@/lib/ui/styles";

export type ManualFormState = {
  title: string;
  description: string;
  link: string;
  startDate: string;
  startTime: string;
  endTime: string;
};

const FORM_KIND = "ACTIVIDAD" as const;

const emptyManual = (ymd: string): ManualFormState => ({
  title: "",
  description: "",
  link: "",
  startDate: ymd,
  startTime: "09:00",
  endTime: "",
});

function eventToManual(e: AlCalendarEventDTO): ManualFormState {
  const s = new Date(e.startsAt);
  const partsS = new Intl.DateTimeFormat("en-CA", {
    timeZone: CALENDAR_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(s);
  const yS = partsS.find((p) => p.type === "year")?.value ?? "";
  const mS = partsS.find((p) => p.type === "month")?.value ?? "";
  const dS = partsS.find((p) => p.type === "day")?.value ?? "";
  const hS = partsS.find((p) => p.type === "hour")?.value ?? "09";
  const minS = partsS.find((p) => p.type === "minute")?.value ?? "00";

  let endTime = "";
  if (e.endsAt) {
    const en = new Date(e.endsAt);
    const partsE = new Intl.DateTimeFormat("en-CA", {
      timeZone: CALENDAR_TZ,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(en);
    endTime = `${partsE.find((p) => p.type === "hour")?.value}:${partsE.find((p) => p.type === "minute")?.value}`;
  }

  return {
    title: e.title,
    description: e.description ?? "",
    link: e.link ?? "",
    startDate: `${yS}-${mS}-${dS}`,
    startTime: `${hS}:${minS}`,
    endTime,
  };
}

const fieldClass =
  "mt-1.5 w-full min-w-0 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-[var(--foreground)] outline-none transition focus:border-[var(--accent)]/50 focus:ring-2 focus:ring-[var(--accent)]/25";

function formatViewDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function IconEye({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconPencil({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function IconCopy({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function IconCheck({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function CopyFieldButton({
  text,
  idleLabel,
  doneLabel,
}: {
  text: string;
  idleLabel: string;
  doneLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [text]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={copied ? doneLabel : idleLabel}
      title={copied ? "Copiado" : "Copiar"}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/50"
    >
      {copied ? (
        <IconCheck className="size-4" />
      ) : (
        <IconCopy className="size-4" />
      )}
    </button>
  );
}

function foldText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

function completionSuffix(query: string, title: string): string | null {
  const q = foldText(query);
  const t = foldText(title);
  if (!q) return null;
  if (!t.startsWith(q)) return null;
  let consumed = 0;
  let i = 0;
  while (i < title.length && consumed < q.length) {
    const piece = foldText(title[i] ?? "");
    if (piece) consumed += piece.length;
    i += 1;
  }
  return title.slice(i);
}

function matchSuggestion(
  query: string,
  suggestions: CalendarAiSuggestion[],
): CalendarAiSuggestion | null {
  if (!query.trim() || suggestions.length === 0) return null;
  return (
    suggestions.find((s) => completionSuffix(query, s.title) !== null) ?? null
  );
}

export function EventFormDialog({
  areaOptions,canUseGeneral,selection,blocked,canCreate,onDenied,
  open,
  event,
  defaultDate,
  onClose,
  onSaved,
  onRequestDelete,
}: {
  onDenied:(message:string)=>void;
  areaOptions:CalendarAreaOption[];canUseGeneral:boolean;selection:CalendarSelection;blocked:boolean;canCreate:boolean;
  open: boolean;
  event: AlCalendarEventDTO | null;
  defaultDate: string;
  onClose: () => void;
  onSaved: () => void;
  onRequestDelete: (id: string) => void;
}) {
  const panelRef = useRef<HTMLFormElement>(null);
  const skipSuggestRef = useRef(true);
  const suggestSeq = useRef(0);
  const lastEventRef = useRef(event);
  if (open) lastEventRef.current = event;
  const shownEvent = open ? event : lastEventRef.current;
  const { mounted, leaving } = useCalDialogPresence(open);
  const active = open && !leaving;
  const [form, setForm] = useState<ManualFormState>(() =>
    event ? eventToManual(event) : emptyManual(defaultDate),
  );
  const initialTarget=()=>event?(event.areaSlug??'general'):selection.kind==='area'?selection.areaSlug:selection.kind==='general'?'general':areaOptions.length===1&&!canUseGeneral?areaOptions[0].slug:'';
  const [target,setTarget]=useState(initialTarget);
  const writable=canCreate&&!blocked&&(!event||event.canEdit);
  const targetSelection=useMemo<CalendarSelection>(()=>target==='general'?{kind:'general'}:{kind:'area',areaSlug:target},[target]);
  const initialTargetRef=useRef(initialTarget);initialTargetRef.current=initialTarget;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<CalendarAiSuggestion[]>([]);
  const [panel, setPanel] = useState<"form" | "ai">("form");
  const [aiBusy, setAiBusy] = useState(false);
  const [mode, setMode] = useState<"view" | "edit">(event ? "view" : "edit");

  useEffect(() => {
    if (!open) return;
    skipSuggestRef.current = true;
    suggestSeq.current += 1;
    setTarget(initialTargetRef.current());
    setForm(event ? eventToManual(event) : emptyManual(defaultDate));
    setError(null);
    setPending(false);
    setSuggestions([]);
    setSuggesting(false);
    setPanel("form");
    setAiBusy(false);
    setMode(event ? "view" : "edit");
  }, [open, event, defaultDate]);

  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mounted]);

  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      if (event) {
        if (mode === "view") {
          panel.querySelector<HTMLButtonElement>("[data-cal-edit]")?.focus();
          return;
        }
        panel.querySelector<HTMLInputElement>("input[name='title']")?.focus();
        return;
      }
      panel.querySelector<HTMLInputElement>("input[name='title']")?.focus();
    }, event ? 220 : 0);
    return () => window.clearTimeout(t);
  }, [active, event, mode]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) {
        e.preventDefault();
        onClose();
        return;
      }
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key === "Enter" &&
        !pending &&
        !aiBusy &&
        panel === "form" &&
        mode === "edit"
      ) {
        e.preventDefault();
        panelRef.current?.requestSubmit();
        return;
      }
      handleFocusTrap(e, panelRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, pending, aiBusy, panel, mode, onClose]);

  useEffect(() => {
    if (!open || mode === "view" || !writable || !target) {
      setSuggesting(false);
      return;
    }
    if (skipSuggestRef.current) {
      skipSuggestRef.current = false;
      setSuggesting(false);
      return;
    }
    const date = form.startDate;
    const query = form.title;
    if (query.trim().length < 2) {
      setSuggestions([]);
      setSuggesting(false);
      return;
    }
    const seq = ++suggestSeq.current;
    setSuggesting(true);
    const t = window.setTimeout(() => {
      void suggestAlCalendarEventAction({ kind: FORM_KIND, date, query,selection:targetSelection }).then(
        (r) => {
          if (seq !== suggestSeq.current) return;
          setSuggesting(false);
          if (r && "suggestions" in r) {
            setSuggestions(r.suggestions);
          }
        },
      );
    }, 380);
    return () => window.clearTimeout(t);
  }, [open, mode, form.startDate, form.title,target,writable,targetSelection]);

  if (!mounted) return null;

  const editingId = shownEvent?.id ?? null;
  const isView = Boolean(editingId) && mode === "view";
  const inlineMatch = matchSuggestion(form.title, suggestions);
  const inlineSuffix = inlineMatch
    ? completionSuffix(form.title, inlineMatch.title)
    : null;

  function applySuggestion(s: CalendarAiSuggestion) {
    skipSuggestRef.current = true;
    setForm((f) => ({ ...f, title: s.title, description: s.notes }));
  }

  async function submit() {
    if(!writable||!target){setError("Elegí una agenda autorizada antes de guardar.");return;}
    const title = form.title.trim();
    if (!title) {
      setError("El título es obligatorio.");
      return;
    }
    if (!form.startTime) {
      setError("La hora de inicio es obligatoria.");
      return;
    }
    setPending(true);
    setError(null);
    const payload = {
      areaSlug:target==="general"?null:target,
      title,
      description: form.description.trim() || null,
      link: form.link.trim() || null,
      kind: FORM_KIND,
      startDate: form.startDate,
      startTime: form.startTime,
      endTime: form.endTime.trim() || null,
    };
    try{
    const r = editingId
      ? await updateAlCalendarEventAction({ id: editingId, ...payload })
      : await createAlCalendarEventAction(payload);
    setPending(false);
    if (r && "error" in r) {
      setError(r.error);
      if(calendarFailureEffect(r).blockMutations)onDenied(r.error);
      return;
    }
    onSaved();
    }catch{setError("No pudimos guardar. Tus datos siguen en el formulario.");}finally{setPending(false);}
  }

  return createPortal(
    <div
      className={`fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4 ${leaving ? "pointer-events-none" : ""}`}
      onClick={() => !pending && !aiBusy && onClose()}
    >
      <div
        className={`liquid-glass-overlay ${leaving ? "cal-dialog-overlay-out" : "cal-dialog-overlay"}`}
        aria-hidden
      />
      <form
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={
          panel === "ai"
            ? "Agregar eventos con IA"
            : isView
              ? "Ver evento"
              : editingId
                ? "Editar evento"
                : "Nuevo evento"
        }
        autoComplete="off"
        inert={leaving || undefined}
        className={`liquid-glass relative z-[1] flex max-h-[min(88dvh,44rem)] w-full min-w-0 max-w-lg flex-col overflow-hidden rounded-2xl ${leaving ? "cal-dialog-panel-out" : "cal-dialog-panel"}`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (panel !== "form" || mode !== "edit") return;
          void submit();
        }}
        style={{
          paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        {blocked&&<p role="alert" className="px-5 pt-4 pr-12 text-sm text-[var(--destructive)]">No se pudo verificar tu acceso. Tus datos siguen acá; podés copiarlos antes de cerrar.</p>}
        <button
          type="button"
          disabled={pending}
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-3 right-3 z-20 inline-flex size-8 items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/50 disabled:opacity-50"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="size-5"
            aria-hidden
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div
            aria-hidden={panel !== "form"}
            inert={panel !== "form" ? true : undefined}
            className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
              panel === "form"
                ? "cal-form-swap cal-form-swap-show"
                : "cal-form-swap cal-form-swap-hide-left"
            }`}
          >
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {editingId ? (
            <div
              aria-hidden={!isView}
              inert={!isView ? true : undefined}
              className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
                isView
                  ? "cal-form-swap cal-form-swap-show"
                  : "cal-form-swap cal-form-swap-hide-left"
              }`}
            >
              <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pt-12 pb-4 sm:px-5">
              <div className="min-w-0 pr-10">
                <p className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
                  Título
                </p>
                <p className="mt-1.5 text-xl font-semibold leading-snug break-words text-[var(--foreground)]">
                  {form.title || "—"}
                </p>
              </div>

              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 pr-10">
                  <p className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
                    Notas
                  </p>
                  {form.description ? (
                    <CopyFieldButton
                      text={form.description}
                      idleLabel="Copiar notas"
                      doneLabel="Notas copiadas"
                    />
                  ) : null}
                </div>
                <p
                  className={`mt-1.5 text-base leading-relaxed break-words whitespace-pre-wrap ${
                    form.description
                      ? "text-[var(--foreground)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {form.description || "Sin notas"}
                </p>
              </div>

              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 pr-10">
                  <p className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
                    Link
                  </p>
                  {form.link ? (
                    <CopyFieldButton
                      text={form.link}
                      idleLabel="Copiar link"
                      doneLabel="Link copiado"
                    />
                  ) : null}
                </div>
                {form.link ? (
                  <a
                    href={form.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 block max-w-full min-w-0 break-all text-base text-[var(--accent)] underline-offset-2 hover:underline"
                  >
                    {calendarLinkLabel(form.link)}
                  </a>
                ) : (
                  <p className="mt-1.5 text-base text-[var(--muted)]">Sin link</p>
                )}
              </div>

              <div className="min-w-0">
                <p className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
                  Fecha
                </p>
                <p className="mt-1.5 text-base font-medium break-words text-[var(--foreground)]">
                  {formatViewDate(form.startDate)}
                </p>
              </div>

              {form.startTime ? (
                <div className={form.endTime ? "grid min-w-0 gap-3 sm:grid-cols-2" : "min-w-0"}>
                  <div className="min-w-0">
                    <p className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
                      {form.endTime ? "Hora inicio" : "Hora"}
                    </p>
                    <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--foreground)]">
                      {form.startTime}
                    </p>
                  </div>
                  {form.endTime ? (
                    <div className="min-w-0">
                      <p className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
                        Hora fin
                      </p>
                      <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--foreground)]">
                        {form.endTime}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}
              </div>
              {writable&&<div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/80 px-4 pt-3 sm:px-5">
                <button
                  type="button"
                  disabled={pending||!writable}
                  onClick={() => onRequestDelete(editingId)}
                  className="ui-btn rounded-full px-3 py-2 text-sm font-medium text-[var(--destructive)] outline-none hover:bg-[var(--destructive)]/10 disabled:opacity-50"
                >
                  Eliminar
                </button>
                <button
                  type="button"
                  data-cal-edit
                  onClick={() => {
                    skipSuggestRef.current = true;
                    setError(null);
                    setMode("edit");
                  }}
                  aria-label="Editar"
                  className="ui-btn inline-flex size-10 items-center justify-center rounded-full text-[var(--foreground)] outline-none hover:bg-[var(--background)]"
                >
                  <IconPencil className="size-5" />
                </button>
              </div>}
            </div>
          ) : null}

          <div
            aria-hidden={Boolean(editingId) && isView}
            inert={Boolean(editingId) && isView ? true : undefined}
            className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
              !editingId || !isView
                ? "cal-form-swap cal-form-swap-show"
                : "cal-form-swap cal-form-swap-hide-right"
            }`}
          >
        <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pt-12 pb-4 sm:px-5">
          <CalendarTargetSelector value={target} onChange={setTarget} areaOptions={areaOptions} canUseGeneral={canUseGeneral} disabled={pending||blocked}/>
          {blocked&&<CopyFieldButton text={JSON.stringify(form,null,2)} idleLabel="Copiar borrador" doneLabel="Borrador copiado"/>}
          {error ? (
            <p
              className="rounded-md border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)]"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <label className="block text-sm font-medium text-[var(--foreground)]">
            Título
            <div
              data-title-autocomplete="inline"
              className="relative mt-1.5 overflow-visible rounded-md border border-[var(--border)] bg-[var(--background)] transition focus-within:border-[var(--accent)]/50 focus-within:ring-2 focus-within:ring-[var(--accent)]/25"
            >
              <div
                aria-hidden
                className={`pointer-events-none absolute inset-0 overflow-hidden py-2.5 pl-3 whitespace-pre ${
                  suggesting ? "pr-12" : "pr-3"
                }`}
              >
                <span className="invisible">{form.title}</span>
                {inlineSuffix ? (
                  <span className="text-[var(--muted)]">{inlineSuffix}</span>
                ) : null}
              </div>
              <input
                name="title"
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (!inlineMatch) return;
                  if (e.key === "Tab" && !e.shiftKey) {
                    e.preventDefault();
                    applySuggestion(inlineMatch);
                    return;
                  }
                  if (
                    e.key === "ArrowRight" &&
                    !e.altKey &&
                    !e.metaKey &&
                    !e.ctrlKey
                  ) {
                    const el = e.currentTarget;
                    if (
                      el.selectionStart === el.value.length &&
                      el.selectionEnd === el.value.length
                    ) {
                      e.preventDefault();
                      applySuggestion(inlineMatch);
                    }
                  }
                }}
                maxLength={500}
                required
                autoComplete="off"
                aria-autocomplete="inline"
                placeholder={
                  suggesting
                    ? "Buscando sugerencias…"
                    : inlineSuffix
                      ? undefined
                      : "Título…"
                }
                className={`relative w-full bg-transparent py-2.5 pl-3 text-[var(--foreground)] outline-none disabled:cursor-not-allowed ${
                  suggesting ? "pr-12" : "pr-3"
                }`}
              />
              {suggesting ? (
                <div className="pointer-events-none absolute top-1/2 right-1.5 z-20 -translate-y-1/2">
                  <SuggestLoader />
                </div>
              ) : null}
            </div>
          </label>

          <label className="block text-sm font-medium text-[var(--foreground)]">
            Notas{" "}
            <span className="font-normal text-[var(--muted)]">(opcional)</span>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              rows={3}
              maxLength={8000}
              className={`${fieldClass} resize-y`}
            />
          </label>

          <label className="block text-sm font-medium text-[var(--foreground)]">
            Link{" "}
            <span className="font-normal text-[var(--muted)]">(opcional)</span>
            <input
              type="text"
              name="link"
              value={form.link}
              onChange={(e) =>
                setForm((f) => ({ ...f, link: e.target.value }))
              }
              maxLength={2000}
              placeholder="https://"
              inputMode="url"
              autoComplete="url"
              className={fieldClass}
            />
          </label>

          <div>
            <label
              htmlFor="cal-event-date"
              className="block text-sm font-medium text-[var(--foreground)]"
            >
              Fecha
            </label>
            <DatePicker
              id="cal-event-date"
              className="mt-1.5"
              value={form.startDate}
              onChange={(startDate) => setForm((f) => ({ ...f, startDate }))}
              required
              aria-label="Fecha"
            />
            <div className="cal-time-fold cal-time-fold-open">
              <div className="cal-time-fold-inner">
                <div className="grid gap-3 pt-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="cal-event-start-time"
                      className="block text-sm font-medium text-[var(--foreground)]"
                    >
                      Hora inicio
                    </label>
                    <TimePicker
                      id="cal-event-start-time"
                      className="mt-1.5"
                      value={form.startTime}
                      onChange={(startTime) =>
                        setForm((f) => ({ ...f, startTime }))
                      }
                      required
                      placeholder="Elegí hora de inicio"
                      aria-label="Hora inicio"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cal-event-end-time"
                      className="block text-sm font-medium text-[var(--foreground)]"
                    >
                      Hora fin{" "}
                      <span className="font-normal text-[var(--muted)]">
                        (opcional)
                      </span>
                    </label>
                    <TimePicker
                      id="cal-event-end-time"
                      className="mt-1.5"
                      value={form.endTime}
                      onChange={(endTime) =>
                        setForm((f) => ({ ...f, endTime }))
                      }
                      clearable
                      placeholder="Sin hora de fin"
                      aria-label="Hora fin"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/80 px-4 pt-3 sm:px-5">
          {editingId&&writable ? (
            <button
              type="button"
              disabled={pending||!writable}
              onClick={() => onRequestDelete(editingId)}
              className="ui-btn rounded-full px-3 py-2 text-sm font-medium text-[var(--destructive)] outline-none hover:bg-[var(--destructive)]/10 disabled:opacity-50"
            >
              Eliminar
            </button>
          ) : (
            <span />
          )}
          <div className="ml-auto flex gap-2">
            {editingId ? (
              <button
                type="button"
                disabled={pending||!writable}
                onClick={() => {
                  skipSuggestRef.current = true;
                  setError(null);
                  if (event) setForm(eventToManual(event));
                  setMode("view");
                }}
                aria-label="Ver"
                className="ui-btn inline-flex size-10 items-center justify-center rounded-full text-[var(--foreground)] outline-none hover:bg-[var(--background)] disabled:opacity-50"
              >
                <IconEye className="size-5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={pending||!writable}
                onClick={() => {
                  setError(null);
                  setPanel("ai");
                }}
                className={btnGhost}
              >
                IA
              </button>
            )}
            <button
              type="submit"
              disabled={pending||!writable}
              className={btnPrimary}
            >
              {pending ? <ButtonSpinner variant="primary" /> : null}
              Guardar
            </button>
          </div>
        </div>
          </div>
          </div>
          </div>
          <div
            aria-hidden={panel !== "ai"}
            inert={panel !== "ai" ? true : undefined}
            className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
              panel === "ai"
                ? "cal-form-swap cal-form-swap-show"
                : "cal-form-swap cal-form-swap-hide-right"
            }`}
          >
            <EventAiPanel
              active={panel === "ai" && active}
              onDenied={onDenied}
              selection={targetSelection} blocked={blocked||!target||!writable}
              contextDate={form.startDate || defaultDate}
              onBack={() => {
                setError(null);
                setPanel("form");
              }}
              onSaved={onSaved}
              onBusyChange={setAiBusy}
            />
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
