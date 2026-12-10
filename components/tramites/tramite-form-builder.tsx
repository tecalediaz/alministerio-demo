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
import { btnGhost, btnPrimary, inputClass, panelClass } from "@/lib/ui/styles";

const FIELD_MOTION_MS = 220;
const OPTION_MOTION_MS = 140;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const fieldLabelClass =
  "mb-1 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]";

function PlusIcon() {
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
      className="size-[22px] shrink-0"
      aria-hidden
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-[1.15rem]"
      aria-hidden
    >
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4h8v2" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5 shrink-0"
      aria-hidden
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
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
    if (labels.length <= 1 || optionIndex === 0) return;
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

  const addFieldButton = (
    <button
      id={`${idPrefix}-add-field`}
      type="button"
      onClick={addField}
      className={`${btnPrimary} shrink-0`}
    >
      Agregar campo
    </button>
  );

  return (
    <section className={`@container ${panelClass}`}>
      <div>
        <div className="flex w-full items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--foreground)]">
            Formulario
          </h2>
          {addFieldButton}
        </div>
        <input type="hidden" name={name} value={json} />
      </div>

      {fields.map((field, index) => {
        const labels = optionLabels[index] ?? [""];
        return (
          <MotionFold
            key={field.id}
            variant="field"
            enter={enteringIds.has(field.id)}
            exiting={leavingIds.has(field.id)}
          >
            <div className="relative mt-5 w-full space-y-4 border-t border-[var(--border)] pt-5">
              <button
                id={`${idPrefix}-field-${index}-remove`}
                type="button"
                className={`${btnGhost} absolute right-2 top-2 size-10 shrink-0 px-0`}
                onClick={() => removeField(field.id)}
                aria-label="Quitar campo"
                title="Quitar campo"
              >
                <CloseIcon />
              </button>
              <div className="grid min-w-0 gap-4 pr-12 @min-[28rem]:grid-cols-2 @min-[44rem]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,.7fr)]">
                <div className="min-w-0">
                  <label
                    htmlFor={`${idPrefix}-field-${index}-label`}
                    className={fieldLabelClass}
                  >
                    Nombre
                  </label>
                  <input
                    id={`${idPrefix}-field-${index}-label`}
                    value={field.label}
                    onChange={(event) =>
                      patchField(index, { label: event.target.value })
                    }
                    className={inputClass}
                    placeholder="Ej. DNI"
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor={`${idPrefix}-field-${index}-type`}
                    className={fieldLabelClass}
                  >
                    Tipo
                  </label>
                  <Select
                    id={`${idPrefix}-field-${index}-type`}
                    value={field.type}
                    onChange={(next) =>
                      patchField(index, {
                        type: next as TramiteFormFieldType,
                      })
                    }
                    options={TRAMITE_FORM_FIELD_TYPES.map((value) => ({
                      value,
                      label: TRAMITE_FORM_FIELD_LABELS[value],
                    }))}
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor={`${idPrefix}-field-${index}-required`}
                    className={fieldLabelClass}
                  >
                    Obligatorio
                  </label>
                  <Select
                    id={`${idPrefix}-field-${index}-required`}
                    value={field.required ? "yes" : "no"}
                    onChange={(next) =>
                      patchField(index, { required: next === "yes" })
                    }
                    options={[
                      { value: "yes", label: "Sí" },
                      { value: "no", label: "No" },
                    ]}
                  />
                </div>
              </div>

              {tramiteFormFieldNeedsOptions(field.type) ? (
                <div>
                  <label
                    htmlFor={`${idPrefix}-field-${index}-options`}
                    className={fieldLabelClass}
                  >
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
                            <div className="min-w-0 max-w-xs flex-1">
                              <input
                                id={
                                  optionIndex === 0
                                    ? `${idPrefix}-field-${index}-options`
                                    : `${idPrefix}-field-${index}-options-${optionIndex}`
                                }
                                value={optionLabel}
                                onChange={(event) =>
                                  setOptionLabel(
                                    index,
                                    optionIndex,
                                    event.target.value,
                                  )
                                }
                                className={inputClass}
                                placeholder="Opción"
                              />
                            </div>
                            {optionIndex === 0 ? (
                              <button
                                type="button"
                                onClick={() => addOption(index)}
                                aria-label="Nueva opción"
                                title="Nueva opción"
                                className={`${btnGhost} size-10 shrink-0 px-0`}
                              >
                                <PlusIcon />
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={`${btnGhost} size-10 shrink-0 px-0 text-red-600 hover:bg-red-600/10 dark:text-red-400`}
                                onClick={() =>
                                  removeOption(index, optionIndex)
                                }
                                aria-label="Quitar opción"
                                title="Quitar opción"
                              >
                                <TrashIcon />
                              </button>
                            )}
                          </div>
                        </MotionFold>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </MotionFold>
        );
      })}
    </section>
  );
}
