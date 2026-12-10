"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  createAlCalendarEventAction,
  updateAlCalendarEventAction,
} from "@/app/actions/al-calendar-events";
import { suggestAlCalendarEventAction } from "@/app/actions/al-calendar-suggest";
import {
  CalendarTargetSelector,
  type CalendarAreaOption,
} from "@/components/al-calendario/calendar-area-filter";
import { useEventAiPanel } from "@/components/al-calendario/event-ai-panel";
import { ButtonSpinner } from "@/components/button-spinner";
import { useUnsavedGuard } from "@/components/use-unsaved-guard";
import { DatePicker, TimePicker } from "@/components/datetime-pickers";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import {
  IconCheck,
  IconCopy,
  IconEdit,
  IconExternal,
  IconSparkle,
  IconTrash,
} from "@/components/ui/icons";
import type { CalendarSelection } from "@/lib/al-calendario/calendar-access";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import {
  calendarFailureEffect,
  type CalendarEventField,
} from "@/lib/al-calendario/calendar-failure";
import {
  KIND_LABEL,
  KIND_TAG_CLASS,
  type CalendarAiSuggestion,
} from "@/lib/al-calendario/calendar-kinds";
import { CALENDAR_TZ } from "@/lib/al-calendario/dates";
import { calendarLinkLabel } from "@/lib/al-calendario/event-link";
import { eventFormMeta, resolveCalendarEventTimes } from "@/lib/al-calendario/event-input";

export type ManualFormState = {
  title: string;
  description: string;
  link: string;
  startDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
};

const DEFAULT_START = "09:00";

const emptyManual = (ymd: string): ManualFormState => ({
  title: "",
  description: "",
  link: "",
  startDate: ymd,
  startTime: DEFAULT_START,
  endTime: "",
  allDay: false,
});

function sameManual(a: ManualFormState, b: ManualFormState): boolean {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.link === b.link &&
    a.startDate === b.startDate &&
    a.allDay === b.allDay &&
    (a.allDay || (a.startTime === b.startTime && a.endTime === b.endTime))
  );
}

function eventToManual(e: AlCalendarEventDTO): ManualFormState {
  const partsS = new Intl.DateTimeFormat("en-CA", {
    timeZone: CALENDAR_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(e.startsAt));
  const part = (type: string, fallback = "") =>
    partsS.find((p) => p.type === type)?.value ?? fallback;

  let endTime = "";
  if (e.endsAt && !e.allDay) {
    const partsE = new Intl.DateTimeFormat("en-CA", {
      timeZone: CALENDAR_TZ,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(e.endsAt));
    endTime = `${partsE.find((p) => p.type === "hour")?.value}:${partsE.find((p) => p.type === "minute")?.value}`;
  }

  return {
    title: e.title,
    description: e.description ?? "",
    link: e.link ?? "",
    startDate: `${part("year")}-${part("month")}-${part("day")}`,
    // Los de todo el día se guardan a las 12:00; si se les quita "Todo el día", arrancan a las 9.
    startTime: e.allDay ? DEFAULT_START : `${part("hour", "09")}:${part("minute", "00")}`,
    endTime,
    allDay: e.allDay,
  };
}

function formatViewDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  const text = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function CopyButton({ text, label = "Copiar" }: { text: string; label?: string }) {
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
      className="btn btn-secondary btn-sm shrink-0"
    >
      {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
      <span aria-live="polite">{copied ? "Copiado" : label}</span>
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
  return suggestions.find((s) => completionSuffix(query, s.title) !== null) ?? null;
}

function DetailRow({
  label,
  action,
  children,
}: {
  label: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="py-3 first:pt-0 last:pb-0">
      <div className="flex min-h-[var(--control-h-sm)] items-center justify-between gap-2">
        <dt className="text-[13px] text-[var(--muted)]">{label}</dt>
        {action}
      </div>
      <dd className="mt-0.5 min-w-0 text-sm text-[var(--foreground)]">{children}</dd>
    </div>
  );
}

export function EventDialog({
  areaOptions,
  canUseGeneral,
  selection,
  blocked,
  canCreate,
  onDenied,
  open,
  suspended = false,
  event,
  defaultDate,
  onClose,
  onSaved,
  onRequestDelete,
}: {
  onDenied: (message: string) => void;
  areaOptions: CalendarAreaOption[];
  canUseGeneral: boolean;
  selection: CalendarSelection;
  blocked: boolean;
  canCreate: boolean;
  open: boolean;
  /** Oculta el panel sin perder su estado (mientras se confirma el borrado). */
  suspended?: boolean;
  event: AlCalendarEventDTO | null;
  defaultDate: string;
  onClose: () => void;
  onSaved: () => void;
  onRequestDelete: (id: string) => void;
}) {
  const uid = useId();
  const formId = `${uid}-form`;
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const skipSuggestRef = useRef(true);
  const suggestSeq = useRef(0);
  const [form, setForm] = useState<ManualFormState>(() =>
    event ? eventToManual(event) : emptyManual(defaultDate),
  );
  const initialTarget = () =>
    event
      ? (event.areaSlug ?? "general")
      : selection.kind === "area"
        ? selection.areaSlug
        : selection.kind === "general"
          ? "general"
          : areaOptions.length === 1 && !canUseGeneral
            ? areaOptions[0].slug
            : "";
  const [target, setTarget] = useState(initialTarget);
  const initialTargetRef = useRef(initialTarget);
  initialTargetRef.current = initialTarget;
  const [mode, setMode] = useState<"view" | "edit" | "duplicate">(event ? "view" : "edit");
  /** Lo que había al abrir el formulario, para saber si hay cambios sin guardar. */
  const [baseline, setBaseline] = useState(() => ({
    form: event ? eventToManual(event) : emptyManual(defaultDate),
    target: initialTarget(),
  }));
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<CalendarEventField, string>>>({});
  const canEditEvent = canCreate && !blocked && (!event || event.canEdit);
  const canDuplicate = Boolean(event) && canCreate && !blocked;
  const writable = mode === "duplicate" ? canDuplicate : canEditEvent;
  // Al editar o duplicar se conservan el tipo y el "todo el día" del original.
  const formKind = eventFormMeta(event).kind;
  const targetSelection = useMemo<CalendarSelection>(
    () => (target === "general" ? { kind: "general" } : { kind: "area", areaSlug: target }),
    [target],
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<CalendarAiSuggestion[]>([]);
  const [panel, setPanel] = useState<"form" | "ai">("form");
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    skipSuggestRef.current = true;
    suggestSeq.current += 1;
    const nextForm = event ? eventToManual(event) : emptyManual(defaultDate);
    const nextTarget = initialTargetRef.current();
    setTarget(nextTarget);
    setForm(nextForm);
    setBaseline({ form: nextForm, target: nextTarget });
    setFieldErrors({});
    setError(null);
    setPending(false);
    setSuggestions([]);
    setSuggesting(false);
    setPanel("form");
    setAiBusy(false);
    setMode(event ? "view" : "edit");
  }, [open, event, defaultDate]);

  const visible = open && !suspended;
  const isView = Boolean(event) && mode === "view";
  const isAi = panel === "ai";
  const dirty =
    open && mode !== "view" && (!sameManual(form, baseline.form) || target !== baseline.target);
  const { guard, dialog: unsavedDialog } = useUnsavedGuard(dirty);

  // Cmd/Ctrl + Enter guarda.
  useEffect(() => {
    if (!visible || isView || isAi) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !pending) {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, isView, isAi, pending]);

  // Sugerencias de título con IA (con espera para no consultar en cada tecla).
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
      void suggestAlCalendarEventAction({
        kind: formKind,
        date,
        query,
        selection: targetSelection,
      })
        .then((r) => {
          if (seq !== suggestSeq.current) return;
          setSuggesting(false);
          if (r && "suggestions" in r) setSuggestions(r.suggestions);
        })
        .catch(() => {
          if (seq === suggestSeq.current) setSuggesting(false);
        });
    }, 380);
    return () => window.clearTimeout(t);
  }, [open, mode, form.startDate, form.title, target, writable, targetSelection, formKind]);

  const ai = useEventAiPanel({
    active: isAi && open,
    onDenied,
    selection: targetSelection,
    blocked: blocked || !target || !writable,
    contextDate: form.startDate || defaultDate,
    onBack: () => {
      setError(null);
      setPanel("form");
    },
    onSaved,
    onBusyChange: setAiBusy,
  });

  const editingId = mode === "edit" ? (event?.id ?? null) : null;
  const inlineMatch = matchSuggestion(form.title, suggestions);
  const inlineSuffix = inlineMatch ? completionSuffix(form.title, inlineMatch.title) : null;

  function applySuggestion(s: CalendarAiSuggestion) {
    skipSuggestRef.current = true;
    setForm((f) => ({ ...f, title: s.title, description: s.notes }));
  }

  function updateForm(patch: Partial<ManualFormState>, clears: CalendarEventField[] = []) {
    setForm((f) => ({ ...f, ...patch }));
    if (clears.length) {
      setFieldErrors((errors) => {
        const next = { ...errors };
        for (const field of clears) delete next[field];
        return next;
      });
    }
  }

  function isWritableTarget(slug: string) {
    return slug === "general" ? canUseGeneral : areaOptions.some((a) => a.slug === slug);
  }

  function startEdit() {
    if (!event) return;
    skipSuggestRef.current = true;
    setError(null);
    setFieldErrors({});
    setBaseline({ form: eventToManual(event), target: event.areaSlug ?? "general" });
    setMode("edit");
    window.setTimeout(() => titleRef.current?.focus(), 0);
  }

  /** Abre el formulario con los datos del evento para crear una copia en otra fecha. */
  function startDuplicate() {
    if (!event) return;
    const copy = eventToManual(event);
    const original = event.areaSlug ?? "general";
    const onlyOption =
      !canUseGeneral && areaOptions.length === 1
        ? areaOptions[0].slug
        : canUseGeneral && areaOptions.length === 0
          ? "general"
          : "";
    const nextTarget = isWritableTarget(original) ? original : onlyOption;
    skipSuggestRef.current = true;
    setError(null);
    setFieldErrors({});
    setForm(copy);
    setTarget(nextTarget);
    setBaseline({ form: copy, target: nextTarget });
    setMode("duplicate");
    window.setTimeout(() => document.getElementById(`${uid}-date`)?.focus(), 0);
  }

  function cancelEdit() {
    if (!event) {
      onClose();
      return;
    }
    skipSuggestRef.current = true;
    setError(null);
    setFieldErrors({});
    setForm(eventToManual(event));
    setTarget(initialTargetRef.current());
    setMode("view");
  }

  async function submit() {
    if (!writable || !target) {
      setError("Elegí una agenda autorizada antes de guardar.");
      return;
    }
    const title = form.title.trim();
    if (!title) {
      setError("El título es obligatorio.");
      return;
    }
    const endTime = form.allDay ? null : form.endTime.trim() || null;
    const times = resolveCalendarEventTimes({
      startDate: form.startDate,
      startTime: form.startTime,
      endTime,
      allDay: form.allDay,
    });
    if (!times.ok) {
      setError(null);
      setFieldErrors({ [times.field]: times.error });
      return;
    }
    setPending(true);
    setError(null);
    setFieldErrors({});
    const payload = {
      areaSlug: target === "general" ? null : target,
      title,
      description: form.description.trim() || null,
      link: form.link.trim() || null,
      kind: formKind,
      allDay: form.allDay,
      startDate: form.startDate,
      startTime: form.allDay ? null : form.startTime,
      endTime,
    };
    try {
      const r = editingId
        ? await updateAlCalendarEventAction({ id: editingId, ...payload })
        : await createAlCalendarEventAction(payload);
      if (r && "error" in r) {
        if (r.field) setFieldErrors({ [r.field]: r.error });
        else setError(r.error);
        if (calendarFailureEffect(r).blockMutations) onDenied(r.error);
        return;
      }
      onSaved();
    } catch {
      setError("No pudimos guardar. Tus datos siguen en el formulario.");
    } finally {
      setPending(false);
    }
  }

  const blockedBanner = blocked ? (
    <div role="alert" className="banner banner-danger mb-4 flex-wrap items-center">
      <p className="min-w-0 flex-1 basis-48">
        No se pudo verificar tu acceso. Tus datos siguen acá; podés copiarlos antes de cerrar.
      </p>
      {!isView ? <CopyButton text={JSON.stringify(form, null, 2)} label="Copiar borrador" /> : null}
    </div>
  ) : null;

  let title: string;
  let body: React.ReactNode;
  let footer: React.ReactNode;

  if (isAi) {
    title = "Cargar varios con IA";
    body = ai.body;
    footer = ai.footer;
  } else if (isView && event) {
    title = "Evento";
    const schedule = event.allDay
      ? "Todo el día"
      : form.endTime
        ? `${form.startTime} a ${form.endTime}`
        : form.startTime;
    body = (
      <>
        {blockedBanner}
        <dl className="divide-y divide-[var(--border-soft)]">
          <DetailRow label="Título">
            <span className="text-base font-semibold break-words">{form.title || "Sin título"}</span>
          </DetailRow>
          <DetailRow label="Agenda">
            <span className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 break-words">{event.areaName}</span>
              {event.kind !== "ACTIVIDAD" ? (
                <span className={`badge ${KIND_TAG_CLASS[event.kind].selected}`}>
                  {KIND_LABEL[event.kind]}
                </span>
              ) : null}
            </span>
          </DetailRow>
          <DetailRow label="Fecha y horario">
            <span className="break-words">{formatViewDate(form.startDate)}</span>
            <span className="block tabular-nums text-[var(--muted)]">{schedule}</span>
          </DetailRow>
          <DetailRow
            label="Notas"
            action={form.description ? <CopyButton text={form.description} /> : undefined}
          >
            {form.description ? (
              <p className="leading-relaxed break-words whitespace-pre-wrap">{form.description}</p>
            ) : (
              <span className="text-[var(--muted)]">Sin notas</span>
            )}
          </DetailRow>
          <DetailRow
            label="Link"
            action={form.link ? <CopyButton text={form.link} /> : undefined}
          >
            {form.link ? (
              <a
                href={form.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full min-w-0 items-center gap-1 text-[var(--accent-text)] underline-offset-2 hover:underline"
              >
                <span className="min-w-0 break-all">{calendarLinkLabel(form.link)}</span>
                <IconExternal size={14} className="shrink-0" />
              </a>
            ) : (
              <span className="text-[var(--muted)]">Sin link</span>
            )}
          </DetailRow>
        </dl>
        {!canEditEvent && !blocked ? (
          <p className="field-help mt-4">No tenés permiso para editar este evento.</p>
        ) : null}
      </>
    );
    footer =
      canEditEvent || canDuplicate ? (
        <>
          {canEditEvent ? (
            <button
              type="button"
              onClick={() => onRequestDelete(event.id)}
              className="btn btn-danger-quiet sm:mr-auto"
            >
              <IconTrash />
              Eliminar
            </button>
          ) : null}
          {canDuplicate ? (
            <button type="button" onClick={startDuplicate} className="btn btn-secondary">
              <IconCopy />
              Duplicar
            </button>
          ) : null}
          {canEditEvent ? (
            <button type="button" data-cal-edit onClick={startEdit} className="btn btn-primary">
              <IconEdit />
              Editar
            </button>
          ) : null}
        </>
      ) : undefined;
  } else {
    title =
      mode === "duplicate" ? "Duplicar evento" : editingId ? "Editar evento" : "Nuevo evento";
    const disabled = pending || !writable;
    body = (
      <form
        id={formId}
        ref={formRef}
        autoComplete="off"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {blockedBanner ? <div className="-mb-4">{blockedBanner}</div> : null}
        {mode === "duplicate" ? (
          <p className="banner banner-info">
            Es una copia del evento. Elegí la nueva fecha y guardá: el original no cambia.
          </p>
        ) : null}
        {error ? (
          <p className="banner banner-danger" role="alert">
            {error}
          </p>
        ) : null}

        <Field
          label="Agenda"
          htmlFor={`${uid}-target`}
          help={!target ? "Elegí en qué agenda se guarda el evento." : undefined}
        >
          <CalendarTargetSelector
            id={`${uid}-target`}
            value={target}
            onChange={setTarget}
            areaOptions={areaOptions}
            canUseGeneral={canUseGeneral}
            disabled={pending || blocked}
          />
        </Field>

        <Field
          label="Título"
          htmlFor={`${uid}-title`}
          help={
            inlineSuffix
              ? "Tab o → para aceptar la sugerencia."
              : suggesting
                ? "Buscando sugerencias…"
                : undefined
          }
        >
          <div className="relative">
            <input
              id={`${uid}-title`}
              ref={titleRef}
              name="title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              onKeyDown={(e) => {
                if (!inlineMatch) return;
                if (e.key === "Tab" && !e.shiftKey) {
                  e.preventDefault();
                  applySuggestion(inlineMatch);
                  return;
                }
                if (e.key === "ArrowRight" && !e.altKey && !e.metaKey && !e.ctrlKey) {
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
              placeholder="Ej.: Reunión de equipo"
              className={`input ${suggesting ? "pr-8" : ""}`}
            />
            {inlineSuffix ? (
              <div
                aria-hidden
                className={`pointer-events-none absolute inset-0 flex items-center overflow-hidden border border-transparent px-2.5 text-sm whitespace-pre ${
                  suggesting ? "pr-8" : ""
                }`}
              >
                <span className="invisible">{form.title}</span>
                <span className="text-[var(--muted)]">{inlineSuffix}</span>
              </div>
            ) : null}
            {suggesting ? (
              <span className="pointer-events-none absolute top-1/2 right-2.5 flex -translate-y-1/2">
                <ButtonSpinner variant="muted" />
              </span>
            ) : null}
          </div>
        </Field>

        <Field label="Notas" htmlFor={`${uid}-notes`} optional>
          <textarea
            id={`${uid}-notes`}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={3}
            maxLength={8000}
            className="textarea"
          />
        </Field>

        <Field label="Link" htmlFor={`${uid}-link`} optional>
          <input
            id={`${uid}-link`}
            type="text"
            name="link"
            value={form.link}
            onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))}
            maxLength={2000}
            placeholder="https://"
            inputMode="url"
            autoComplete="url"
            className="input"
          />
        </Field>

        <Field label="Fecha" htmlFor={`${uid}-date`} error={fieldErrors.startDate}>
          <DatePicker
            id={`${uid}-date`}
            value={form.startDate}
            onChange={(startDate) => updateForm({ startDate }, ["startDate", "startTime", "endTime"])}
            required
            aria-label="Fecha"
          />
        </Field>

        <label className="flex items-center gap-2 text-sm text-[var(--foreground)]">
          <input
            type="checkbox"
            checked={form.allDay}
            onChange={(e) => updateForm({ allDay: e.target.checked }, ["startTime", "endTime"])}
            disabled={disabled}
            className="size-4 accent-[var(--accent)]"
          />
          Todo el día
        </label>

        {!form.allDay ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Hora de inicio" htmlFor={`${uid}-start`} error={fieldErrors.startTime}>
              <TimePicker
                id={`${uid}-start`}
                value={form.startTime}
                onChange={(startTime) => updateForm({ startTime }, ["startTime", "endTime"])}
                required
                placeholder="Elegí hora"
                aria-label="Hora de inicio"
              />
            </Field>
            <Field
              label="Hora de fin"
              htmlFor={`${uid}-end`}
              optional
              error={fieldErrors.endTime}
            >
              <TimePicker
                id={`${uid}-end`}
                value={form.endTime}
                onChange={(endTime) => updateForm({ endTime }, ["endTime"])}
                clearable
                placeholder="Sin hora"
                aria-label="Hora de fin"
              />
            </Field>
          </div>
        ) : null}

        {!event ? (
          <div className="border-t border-[var(--border-soft)] pt-4">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setError(null);
                setPanel("ai");
              }}
              className="btn btn-secondary"
            >
              <IconSparkle />
              Cargar varios con IA
            </button>
            <p className="field-help">
              {target
                ? "Pegá un listado o contá qué hay que agendar y la IA arma los eventos."
                : "Elegí primero una agenda para usar la IA."}
            </p>
          </div>
        ) : null}
      </form>
    );
    footer = (
      <>
        <button
          type="button"
          disabled={pending}
          onClick={() => guard(cancelEdit)}
          className="btn btn-secondary"
        >
          Cancelar
        </button>
        <button type="submit" form={formId} disabled={disabled} className="btn btn-primary">
          {pending ? <ButtonSpinner variant="primary" /> : null}
          Guardar
        </button>
      </>
    );
  }

  return (
    <>
      <Dialog
        open={visible}
        onClose={() => guard(onClose)}
        title={title}
        variant="panel"
        busy={pending || aiBusy}
        initialFocus={event ? "[data-cal-edit]" : "input[name='title']"}
        footer={footer}
      >
        {body}
      </Dialog>
      {unsavedDialog}
    </>
  );
}
