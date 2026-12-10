"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { saveAreaSedeAction, saveAreaFaqsAction } from "@/app/actions/area-content";
import { PendingLabel } from "@/components/button-spinner";
import { useToast } from "@/components/ui/toast";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
import { useUnsavedGuard } from "@/components/use-unsaved-guard";
import type { AreaContent, AreaContentState } from "@/lib/area-content";
import { areaMapUrls, parseCoordinate } from "@/lib/area-map";
import { areaDraftResetKey } from "@/lib/area-workspace";
import { AreaDraftBoundary } from "./area-draft-boundary";
import { AreaFaqEditor } from "./area-faq-editor";
import { SedeHoursField } from "./sede-hours-field";

export function AreaContentForm({ initial, section = "sede" }: { initial: AreaContent; section?: "sede" | "faqs" }) {
  return <AreaContentEditor key={areaDraftResetKey(section, initial.areaSlug)} initial={initial} section={section} />;
}

function AreaContentEditor({ initial, section }: { initial: AreaContent; section: "sede" | "faqs" }) {
  const id = useId();
  const toast = useToast();
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [draft, setDraft] = useState(initial);
  const [revision, setRevision] = useState(initial.revision);
  const [savedFaqs, setSavedFaqs] = useState(() => JSON.stringify(initial.faqs));
  const [latitude, setLatitude] = useState(initial.latitude === null ? "" : String(initial.latitude));
  const [longitude, setLongitude] = useState(initial.longitude === null ? "" : String(initial.longitude));

  const save = useCallback(
    async (previous: AreaContentState, data: FormData) => {
      const result = await (section === "sede" ? saveAreaSedeAction : saveAreaFaqsAction)(previous, data);
      if (result.ok) {
        if (result.revision !== undefined) setRevision(result.revision);
        const sent = data.get("faqs");
        if (typeof sent === "string") setSavedFaqs(sent);
      }
      return result;
    },
    [section],
  );
  const [state, submit, pending] = usePreservedFormAction(save, {} as AreaContentState);

  useEffect(() => {
    if (state.ok) toast.success("Cambios guardados");
    else if (state.error) errorRef.current?.scrollIntoView({ block: "center" });
  }, [state, toast]);

  const faqsJson = JSON.stringify(draft.faqs);
  const dirty = section === "faqs" && faqsJson !== savedFaqs;
  // Preguntas frecuentes: recargar, cerrar la pestaña o salir por la barra lateral pide confirmar.
  const { dialog } = useUnsavedGuard(dirty);

  const hidden = (
    <>
      <input type="hidden" name="areaSlug" value={initial.areaSlug} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="faqs" value={faqsJson} />
    </>
  );
  const errorBanner = state.error ? (
    <p ref={errorRef} role="alert" className="banner banner-danger">
      {state.error}
    </p>
  ) : null;
  const saveButton = (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      <PendingLabel pending={pending} idle="Guardar cambios" busyLabel="Guardando…" />
    </button>
  );

  if (section === "faqs") {
    return (
      <AreaDraftBoundary savedVersion={revision}>
        <form onSubmit={submit} className="min-w-0">
          {hidden}
          <div className="max-w-3xl space-y-3 pb-4">
            {errorBanner}
            <fieldset disabled={pending} className="min-w-0">
              <AreaFaqEditor
                items={draft.faqs}
                onChange={(faqs) => setDraft((current) => ({ ...current, faqs }))}
                disabled={pending}
                errors={state.errors}
              />
            </fieldset>
          </div>
          <div className="savebar justify-start">
            <div className="flex w-full max-w-3xl items-center justify-between gap-3">
              <p role="status" className="min-w-0 text-[13px] text-[var(--muted)]">
                {dirty ? "Hay cambios sin guardar" : ""}
              </p>
              {saveButton}
            </div>
          </div>
        </form>
        {dialog}
      </AreaDraftBoundary>
    );
  }

  const parsedLatitude = latitude.trim() ? parseCoordinate(latitude) : null;
  const parsedLongitude = longitude.trim() ? parseCoordinate(longitude) : null;
  const map = parsedLatitude !== null && parsedLongitude !== null ? areaMapUrls(parsedLatitude, parsedLongitude) : null;
  const coordinateHint =
    !latitude.trim() && !longitude.trim()
      ? "Completá latitud y longitud para previsualizar la ubicación."
      : !map
        ? "Esas coordenadas no se pueden ubicar. Usá decimal, por ejemplo -29.433, o grados, por ejemplo 29°25'58.9\"S."
        : null;
  const addressError = state.errors?.address;

  return (
    <AreaDraftBoundary savedVersion={revision}>
      <form onSubmit={submit} className="card min-w-0">
        {hidden}
        <fieldset disabled={pending} className="min-w-0">
          <section className="card-body space-y-3">
            <h2 className="section-title">Sede del área</h2>
            {errorBanner}
            <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,.8fr)]">
              <div className="grid min-w-0 grid-cols-1 items-start gap-3 sm:grid-cols-2">
                <input type="hidden" name="city" value={initial.city} />
                <div className="col-span-full min-w-0">
                  <label className="field-label" htmlFor={`${id}-address`}>
                    Dirección
                  </label>
                  <input
                    id={`${id}-address`}
                    name="address"
                    value={draft.address}
                    maxLength={300}
                    aria-invalid={Boolean(addressError)}
                    aria-describedby={addressError ? `${id}-address-error` : undefined}
                    onChange={(event) => setDraft((current) => ({ ...current, address: event.target.value }))}
                    className="input"
                  />
                  {addressError ? (
                    <p id={`${id}-address-error`} className="field-error">
                      {addressError}
                    </p>
                  ) : null}
                </div>
                <SedeHoursField id={`${id}-hours`} initial={initial.hours} disabled={pending} error={state.errors?.hours} />
                {(["latitude", "longitude"] as const).map((key) => {
                  const error = state.errors?.[key];
                  return (
                    <div key={key} className="min-w-0">
                      <label className="field-label" htmlFor={`${id}-${key}`}>
                        {key === "latitude" ? "Latitud" : "Longitud"}
                      </label>
                      <input
                        id={`${id}-${key}`}
                        name={key}
                        inputMode="decimal"
                        value={key === "latitude" ? latitude : longitude}
                        onChange={(event) => (key === "latitude" ? setLatitude : setLongitude)(event.target.value)}
                        className="input"
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? `${id}-${key}-error` : `${id}-coordinates`}
                      />
                      {error ? (
                        <p id={`${id}-${key}-error`} className="field-error">
                          {error}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
                <p id={`${id}-coordinates`} className="col-span-full text-xs text-[var(--muted)]">
                  Ingresá las coordenadas de la sede real para ubicarla en el mapa. Podés obtenerlas desde
                  OpenStreetMap, en decimal o en grados.
                </p>
              </div>
              <div className="min-w-0 self-start">
                {map ? (
                  <>
                    <iframe
                      key={map.embed}
                      title="Previsualización de la sede del área"
                      src={map.embed}
                      loading="lazy"
                      className="h-64 w-full rounded-lg border border-[var(--border)]"
                    />
                    <p className="mt-2 text-xs text-[var(--muted)]">
                      ©{" "}
                      <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
                        OpenStreetMap
                      </a>{" "}
                      ·{" "}
                      <a className="underline" href={map.open} target="_blank" rel="noopener noreferrer">
                        Abrir mapa
                      </a>
                    </p>
                  </>
                ) : (
                  <div className="flex min-h-48 items-center justify-center rounded-lg border border-dashed border-[var(--border)] p-4 text-center text-[13px] text-[var(--muted)]">
                    {coordinateHint}
                  </div>
                )}
              </div>
            </div>
          </section>
        </fieldset>
        <div className="flex justify-end border-t border-[var(--border-soft)] px-3.5 py-2.5">{saveButton}</div>
      </form>
    </AreaDraftBoundary>
  );
}
