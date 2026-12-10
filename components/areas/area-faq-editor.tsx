"use client";

import { useEffect, useState } from "react";
import type { AreaFaq } from "@/lib/area-content";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { EmptyState } from "@/components/empty-state";
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from "@/components/ui/icons";

const MAX_FAQS = 30;

export function AreaFaqEditor({
  items,
  onChange,
  disabled,
  errors = {},
}: {
  items: AreaFaq[];
  onChange: (items: AreaFaq[]) => void;
  disabled: boolean;
  errors?: Record<string, string>;
}) {
  const [removing, setRemoving] = useState<AreaFaq | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const full = items.length >= MAX_FAQS;

  useEffect(() => {
    if (!focusId) return;
    document.getElementById(`faq-${focusId}-question`)?.focus();
    setFocusId(null);
  }, [focusId]);

  const update = (id: string, patch: Partial<AreaFaq>) =>
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const move = (index: number, delta: number) => {
    const next = [...items];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const remove = (id: string) => onChange(items.filter((row) => row.id !== id));
  const add = () => {
    if (full) return;
    const id = crypto.randomUUID();
    onChange([...items, { id, question: "", answer: "", published: true }]);
    setFocusId(id);
  };

  const addButton = (
    <button type="button" className="btn btn-secondary" disabled={disabled || full} onClick={add}>
      <IconPlus />
      Agregar pregunta
    </button>
  );

  return (
    <div className="min-w-0 space-y-3">
      {errors.faqs ? (
        <p role="alert" className="banner banner-danger">
          {errors.faqs}
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="card">
          <EmptyState
            title="Esta área no tiene preguntas frecuentes"
            description="Agregá las consultas más habituales para que aparezcan en la página del área."
            action={addButton}
          />
        </div>
      ) : (
        <>
          <ol className="space-y-3">
            {items.map((item, index) => {
              const questionError = errors[`faqs.${index}.question`];
              const answerError = errors[`faqs.${index}.answer`];
              const questionId = `faq-${item.id}-question`;
              const answerId = `faq-${item.id}-answer`;
              return (
                <li key={item.id} className="card min-w-0">
                  <div className="card-head">
                    <h2 className="section-title">Pregunta {index + 1}</h2>
                    {!item.published ? <span className="badge">Oculta</span> : null}
                  </div>
                  <div className="card-body space-y-3">
                    <div className="min-w-0">
                      <label htmlFor={questionId} className="field-label">
                        Pregunta
                      </label>
                      <input
                        id={questionId}
                        value={item.question}
                        maxLength={200}
                        disabled={disabled}
                        onChange={(event) => update(item.id, { question: event.target.value })}
                        className="input"
                        aria-invalid={Boolean(questionError)}
                        aria-describedby={questionError ? `${questionId}-error` : undefined}
                      />
                      {questionError ? (
                        <p id={`${questionId}-error`} className="field-error">
                          {questionError}
                        </p>
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <label htmlFor={answerId} className="field-label">
                        Respuesta
                      </label>
                      <textarea
                        id={answerId}
                        rows={4}
                        value={item.answer}
                        maxLength={4000}
                        disabled={disabled}
                        onChange={(event) => update(item.id, { answer: event.target.value })}
                        className="textarea"
                        aria-invalid={Boolean(answerError)}
                        aria-describedby={answerError ? `${answerId}-error` : undefined}
                      />
                      {answerError ? (
                        <p id={`${answerId}-error`} className="field-error">
                          {answerError}
                        </p>
                      ) : null}
                    </div>
                    <label className="flex w-fit items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={item.published}
                        disabled={disabled}
                        onChange={(event) => update(item.id, { published: event.target.checked })}
                        className="size-4 accent-[var(--accent)]"
                      />
                      Mostrar en la página
                    </label>
                  </div>
                  <div className="flex items-center gap-1 border-t border-[var(--border-soft)] px-2 py-1.5">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={disabled || index === 0}
                      onClick={() => move(index, -1)}
                      aria-label={`Subir pregunta ${index + 1}`}
                    >
                      <IconArrowUp />
                      Subir
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={disabled || index === items.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label={`Bajar pregunta ${index + 1}`}
                    >
                      <IconArrowDown />
                      Bajar
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-quiet btn-sm ml-auto"
                      disabled={disabled}
                      onClick={() =>
                        item.question.trim() || item.answer.trim() ? setRemoving(item) : remove(item.id)
                      }
                      aria-label={`Quitar pregunta ${index + 1}`}
                    >
                      <IconTrash />
                      Quitar
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {addButton}
            <p className="text-[13px] text-[var(--muted)]">
              {items.length} de {MAX_FAQS}
              {full ? " · Llegaste al máximo. Quitá una para agregar otra." : ""}
            </p>
          </div>
        </>
      )}

      <ConfirmDeleteDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove(removing.id);
          setRemoving(null);
        }}
        title="Quitar pregunta"
        description={
          removing
            ? `Se quita “${removing.question.trim() || "Pregunta sin título"}” de la lista. El cambio se aplica cuando guardás.`
            : undefined
        }
        confirmButtonText="Quitar"
        pendingButtonText="Quitando…"
      />
    </div>
  );
}
