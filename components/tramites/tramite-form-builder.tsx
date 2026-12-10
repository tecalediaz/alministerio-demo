"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  TRAMITE_FORM_FIELD_LABELS,
  TRAMITE_FORM_FIELD_TYPES,
  TRAMITE_RESERVED_FIELD_NAMES,
  slugifyTramite,
  tramiteFormFieldNeedsOptions,
  type SiteTramiteFormField,
  type TramiteFormFieldType,
} from "@/lib/site-tramites";
import { Select } from "@/components/select";
import { IconPlus } from "@/components/ui/icons";

const FIELD_MOTION_MS = 220;
const OPTION_MOTION_MS = 140;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function fieldNameFromLabel(label: string, used: Set<string>): string {
  const generated = slugifyTramite(label).replace(/-/g, "_").slice(0, 56) || "campo";
  const base = (TRAMITE_RESERVED_FIELD_NAMES as readonly string[]).includes(generated)
    ? `campo_${generated}`
    : generated;
  let name = base;
  let n = 2;
  while (used.has(name)) {
    name = `${base}_${n}`;
    n += 1;
  }
  return name;
}

function optionValueFromLabel(label: string, used: Set<string>): string {
  const base = slugifyTramite(label).replace(/-/g, "_") || "opcion";
  let value = base;
  let n = 2;
  while (used.has(value)) {
    value = `${base}_${n}`;
    n += 1;
  }
  return value;
}

function optionsFromLabels(
  labels: string[],
): { value: string; label: string }[] {
  const used = new Set<string>();
  const options: { value: string; label: string }[] = [];
  for (const raw of labels) {
    const label = raw.trim();
    if (!label) continue;
    const value = optionValueFromLabel(label, used);
    used.add(value);
    options.push({ value, label });
  }
  return options;
}

function labelsFromField(field: SiteTramiteFormField): string[] {
  const labels = field.options?.map((option) => option.label) ?? [];
  return labels.length > 0 ? labels : [""];
}

function MotionFold({
  variant,
  enter,
  exiting,
  children,
}: {
  variant: "field" | "option";
  enter: boolean;
  exiting: boolean;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(() => !enter);

  useEffect(() => {
    if (opened) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setOpened(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [opened]);

  const phase = exiting ? " is-exit" : opened ? "" : " is-enter";
  const fold =
    variant === "field" ? "tramite-form-field-fold" : "tramite-form-option-fold";
  const inner =
    variant === "field"
      ? "tramite-form-field-fold-inner"
      : "tramite-form-option-fold-inner";

  return (
    <div className={`${fold}${phase}`}>
      <div className={inner}>{children}</div>
    </div>
  );
}

export function TramiteFormBuilder({
  name,
  initialFields,
  idPrefix = "tramite-form",
  onFieldCountChange,
}: {
  name: string;
  initialFields: SiteTramiteFormField[];
  idPrefix?: string;
  onFieldCountChange?: (count: number) => void;
}) {
  const [fields, setFields] = useState<SiteTramiteFormField[]>(initialFields);
  const [optionLabels, setOptionLabels] = useState<string[][]>(() =>
    initialFields.map(labelsFromField),
  );
  const [enteringIds, setEnteringIds] = useState<Set<string>>(() => new Set());
  const [leavingIds, setLeavingIds] = useState<Set<string>>(() => new Set());
  const [enteringOptions, setEnteringOptions] = useState<Set<string>>(
    () => new Set(),
  );
  const [leavingOptions, setLeavingOptions] = useState<Set<string>>(
    () => new Set(),
  );
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;
  const leaveFieldTimers = useRef(new Map<string, number>());
  const leaveOptionTimers = useRef(new Map<string, number>());

  useEffect(() => {
    const fieldTimers = leaveFieldTimers.current;
    const optionTimers = leaveOptionTimers.current;
    return () => {
      fieldTimers.forEach((timer) => window.clearTimeout(timer));
      optionTimers.forEach((timer) => window.clearTimeout(timer));
      fieldTimers.clear();
      optionTimers.clear();
    };
  }, []);

  const json = useMemo(
    () =>
      JSON.stringify(
        fields.flatMap((field, index) => {
          if (leavingIds.has(field.id)) return [];
          if (!tramiteFormFieldNeedsOptions(field.type)) {
            const withoutOptions = { ...field };
            delete withoutOptions.options;
            return [withoutOptions];
          }
          return [
            {
              ...field,
              options: optionsFromLabels(optionLabels[index] ?? []),
            },
          ];
        }),
      ),
    [fields, optionLabels, leavingIds],
  );

  const committedFieldCount = fields.reduce(
    (count, field) => count + (leavingIds.has(field.id) ? 0 : 1),
    0,
  );

  useLayoutEffect(() => {
    onFieldCountChange?.(committedFieldCount);
  }, [committedFieldCount, onFieldCountChange]);

  function addField() {
    const id = crypto.randomUUID();
    setFields((prev) => {
      const used = new Set(prev.map((field) => field.name));
      return [
        ...prev,
        {
          id,
          name: fieldNameFromLabel("campo", used),
          type: "text",
          label: "",
          required: true,
        },
      ];
    });
    setOptionLabels((prev) => [...prev, [""]]);
    if (!prefersReducedMotion()) {
      setEnteringIds((prev) => new Set(prev).add(id));
    }
  }

  function patchField(
    index: number,
    patch: Partial<Pick<SiteTramiteFormField, "type" | "label" | "required">>,
  ) {
    setFields((prev) =>
      prev.map((field, i) => {
        if (i !== index) return field;
        const next: SiteTramiteFormField = { ...field, ...patch };
        if (patch.label != null) {
          const used = new Set(
            prev.filter((_, j) => j !== index).map((item) => item.name),
          );
          next.name = fieldNameFromLabel(patch.label, used);
        }
        return next;
      }),
    );
  }

  function commitRemoveField(id: string) {
    const index = fieldsRef.current.findIndex((field) => field.id === id);
    if (index < 0) return;
    setFields((prev) => prev.filter((field) => field.id !== id));
    setOptionLabels((prev) => prev.filter((_, i) => i !== index));
    setEnteringIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setLeavingIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function removeField(id: string) {
    if (leaveFieldTimers.current.has(id)) return;
    if (prefersReducedMotion()) {
      commitRemoveField(id);
      return;
    }
    setLeavingIds((prev) => new Set(prev).add(id));
    const timer = window.setTimeout(() => {
      leaveFieldTimers.current.delete(id);
      commitRemoveField(id);
    }, FIELD_MOTION_MS);
    leaveFieldTimers.current.set(id, timer);
  }

  function setOptionLabel(fieldIndex: number, optionIndex: number, value: string) {
    setOptionLabels((prev) =>
      prev.map((labels, i) =>
        i === fieldIndex
          ? labels.map((label, j) => (j === optionIndex ? value : label))
          : labels,
      ),
    );
  }

  function addOption(fieldIndex: number) {
    const fieldId = fields[fieldIndex].id;
    const newIndex = (optionLabels[fieldIndex] ?? [""]).length;
    const key = `${fieldId}:${newIndex}`;
    setOptionLabels((prev) =>
      prev.map((labels, i) => (i === fieldIndex ? [...labels, ""] : labels)),
    );
    if (!prefersReducedMotion()) {
      setEnteringOptions((prev) => new Set(prev).add(key));
    }
  }

  function commitRemoveOption(fieldIndex: number, optionIndex: number) {
    const fieldId = fieldsRef.current[fieldIndex]?.id;
    setOptionLabels((prev) =>
      prev.map((labels, i) => {
        if (i !== fieldIndex || labels.length <= 1) return labels;
        return labels.filter((_, j) => j !== optionIndex);
      }),
    );
    if (!fieldId) return;
    const prefix = `${fieldId}:`;
    const remap = (prev: Set<string>) => {
      const next = new Set<string>();
      for (const item of prev) {
        if (!item.startsWith(prefix)) {
          next.add(item);
          continue;
        }
        const n = Number(item.slice(prefix.length));
        if (n === optionIndex) continue;
        next.add(n > optionIndex ? `${fieldId}:${n - 1}` : item);
      }
      return next;
    };
    setEnteringOptions(remap);
    setLeavingOptions(remap);
  }

  function removeOption(fieldIndex: number, optionIndex: number) {
    const labels = optionLabels[fieldIndex] ?? [""];
    if (labels.length <= 1) return;
    const fieldId = fields[fieldIndex].id;
    const key = `${fieldId}:${optionIndex}`;
    if (leaveOptionTimers.current.has(key)) return;
    if (prefersReducedMotion()) {
      commitRemoveOption(fieldIndex, optionIndex);
      return;
    }
    setLeavingOptions((prev) => new Set(prev).add(key));
    const timer = window.setTimeout(() => {
      leaveOptionTimers.current.delete(key);
      commitRemoveOption(fieldIndex, optionIndex);
    }, OPTION_MOTION_MS);
    leaveOptionTimers.current.set(key, timer);
  }

  return (
    <section className="card overflow-hidden">
      <div className="card-head">
        <h2 className="section-title">Campos del formulario</h2>
        <span className="text-xs text-[var(--muted)]">
          {committedFieldCount === 1 ? "1 campo" : `${committedFieldCount} campos`}
        </span>
      </div>
      <div className="card-body">
        <input type="hidden" name={name} value={json} />
        <p className="field-help mt-0">
          Son las preguntas que la persona completa en el sitio, en este orden.
        </p>
        {committedFieldCount === 0 ? (
          <p className="mt-2 text-[13px] text-[var(--muted)]">
            Todavía no hay campos. Agregá al menos uno para poder guardar.
          </p>
        ) : null}

        {fields.map((field, index) => {
          const labels = optionLabels[index] ?? [""];
          const liveOptions = labels.filter(
            (_, optionIndex) => !leavingOptions.has(`${field.id}:${optionIndex}`),
          ).length;
          return (
            <MotionFold
              key={field.id}
              variant="field"
              enter={enteringIds.has(field.id)}
              exiting={leavingIds.has(field.id)}
            >
              <fieldset className="mt-3 min-w-0 rounded-md border border-[var(--border)] p-3">
                <legend className="px-1 text-xs text-[var(--muted)]">Campo {index + 1}</legend>
                <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <label htmlFor={`${idPrefix}-field-${index}-label`} className="field-label">
                      Nombre
                    </label>
                    <input
                      id={`${idPrefix}-field-${index}-label`}
                      value={field.label}
                      onChange={(event) => patchField(index, { label: event.target.value })}
                      className="input"
                      placeholder="Ej. DNI"
                    />
                  </div>
                  <div className="min-w-0">
                    <label htmlFor={`${idPrefix}-field-${index}-type`} className="field-label">
                      Tipo
                    </label>
                    <Select
                      id={`${idPrefix}-field-${index}-type`}
                      value={field.type}
                      onChange={(next) => patchField(index, { type: next as TramiteFormFieldType })}
                      options={TRAMITE_FORM_FIELD_TYPES.map((value) => ({
                        value,
                        label: TRAMITE_FORM_FIELD_LABELS[value],
                      }))}
                    />
                  </div>
                </div>

                {tramiteFormFieldNeedsOptions(field.type) ? (
                  <div className="mt-3">
                    <label htmlFor={`${idPrefix}-field-${index}-options`} className="field-label">
                      Opciones
                    </label>
                    <div className="space-y-2">
                      {labels.map((optionLabel, optionIndex) => {
                        const optionKey = `${field.id}:${optionIndex}`;
                        return (
                          <MotionFold
                            key={optionKey}
                            variant="option"
                            enter={enteringOptions.has(optionKey)}
                            exiting={leavingOptions.has(optionKey)}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                id={
                                  optionIndex === 0
                                    ? `${idPrefix}-field-${index}-options`
                                    : `${idPrefix}-field-${index}-options-${optionIndex}`
                                }
                                value={optionLabel}
                                onChange={(event) => setOptionLabel(index, optionIndex, event.target.value)}
                                className="input min-w-0 flex-1 sm:max-w-xs"
                                placeholder={`Opción ${optionIndex + 1}`}
                                aria-label={`Opción ${optionIndex + 1}`}
                              />
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm shrink-0"
                                disabled={liveOptions <= 1}
                                onClick={() => removeOption(index, optionIndex)}
                                aria-label={`Quitar opción ${optionIndex + 1}`}
                              >
                                Quitar
                              </button>
                            </div>
                          </MotionFold>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => addOption(index)}
                      className="btn btn-secondary btn-sm mt-2"
                    >
                      <IconPlus size={14} />
                      Agregar opción
                    </button>
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input
                      id={`${idPrefix}-field-${index}-required`}
                      type="checkbox"
                      className="size-4 accent-[var(--accent)]"
                      checked={field.required}
                      onChange={(event) => patchField(index, { required: event.target.checked })}
                    />
                    Obligatorio
                  </label>
                  <button
                    id={`${idPrefix}-field-${index}-remove`}
                    type="button"
                    className="btn btn-danger-quiet btn-sm"
                    onClick={() => removeField(field.id)}
                  >
                    Quitar campo
                  </button>
                </div>
              </fieldset>
            </MotionFold>
          );
        })}

        <button
          id={`${idPrefix}-add-field`}
          type="button"
          onClick={addField}
          className="btn btn-secondary mt-3"
        >
          <IconPlus />
          Agregar campo
        </button>
      </div>
    </section>
  );
}
