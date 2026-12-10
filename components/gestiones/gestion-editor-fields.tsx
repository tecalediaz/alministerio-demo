"use client";

import { Select } from "@/components/select";
import { GESTION_SUMMARY_MAX, GESTION_TITLE_MAX } from "@/lib/gestiones";

export type GestionDestination = { value: string; label: string };

/** Campos de texto de un destacado: destino (si el área no está fija), título y descripción. */
export function GestionEditorFields({
  id,
  title,
  setTitle,
  summary,
  setSummary,
  disabled,
  areaSlug,
  setAreaSlug,
  fixedAreaSlug,
  destinations,
}: {
  id: string;
  title: string;
  setTitle: (value: string) => void;
  summary: string;
  setSummary: (value: string) => void;
  disabled: boolean;
  areaSlug: string;
  setAreaSlug: (value: string) => void;
  fixedAreaSlug?: string;
  destinations: GestionDestination[];
}) {
  return (
    <div className="grid min-w-0 gap-3">
      {fixedAreaSlug !== undefined ? (
        <input type="hidden" name="areaSlug" value={fixedAreaSlug} />
      ) : (
        <div className="min-w-0">
          <label className="field-label" htmlFor={`${id}-scope`}>
            Mostrar en
          </label>
          <Select
            id={`${id}-scope`}
            name="areaSlug"
            value={areaSlug}
            onChange={setAreaSlug}
            options={destinations}
            disabled={disabled}
            className="w-full"
          />
          <p className="field-help">El inicio del sitio o la página de un área.</p>
        </div>
      )}
      <div className="min-w-0">
        <label className="field-label" htmlFor={`${id}-title`}>
          Título
        </label>
        <input
          id={`${id}-title`}
          name="title"
          required
          maxLength={GESTION_TITLE_MAX}
          value={title}
          disabled={disabled}
          onChange={(event) => setTitle(event.target.value)}
          className="input"
        />
      </div>
      <div className="min-w-0">
        <label className="field-label" htmlFor={`${id}-summary`}>
          Descripción
        </label>
        <textarea
          id={`${id}-summary`}
          name="summary"
          required
          rows={5}
          maxLength={GESTION_SUMMARY_MAX}
          value={summary}
          disabled={disabled}
          onChange={(event) => setSummary(event.target.value)}
          aria-describedby={`${id}-summary-help`}
          className="textarea"
        />
        <p id={`${id}-summary-help`} className="field-help flex justify-between gap-2">
          <span>Breve: se muestra completa junto a la imagen.</span>
          <span className={`tabular-nums ${summary.length > GESTION_SUMMARY_MAX ? "text-[var(--destructive)]" : ""}`}>
            {summary.length}/{GESTION_SUMMARY_MAX}
          </span>
        </p>
      </div>
    </div>
  );
}
