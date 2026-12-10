"use client";

import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAreaCatalogAction, saveAreaCatalogAction } from "@/app/actions/areas-catalog";
import { CardImagePicker } from "@/components/card-image-picker";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { PendingLabel } from "@/components/button-spinner";
import { PendingLink } from "@/components/pending-link";
import { Select } from "@/components/select";
import { IconPlus } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
import { useUnsavedGuard } from "@/components/use-unsaved-guard";
import { useFormDirty } from "@/components/areas/use-form-dirty";
import { SedeHoursField } from "@/components/areas/sede-hours-field";
import { areaMapUrls, parseCoordinate } from "@/lib/area-map";
import {
  AREA_KINDS,
  AREA_NEED_LABEL,
  AREA_NEEDS,
  type AreaRecord,
  type AreaSuggestion,
  type AreaWriteState,
  type SedeDraft,
  type SedeRecord,
} from "@/lib/areas/catalog";
type AccountOption = { id: string; name: string };
type SedeFormItem = SedeDraft & { key: string };

function emptySede(): SedeFormItem {
  return {
    key: crypto.randomUUID(),
    id: "",
    name: "",
    address: "",
    hours: "",
    latitude: "",
    longitude: "",
  };
}

function fromRecord(sede: SedeRecord): SedeFormItem {
  return {
    key: sede.id,
    id: sede.id,
    name: sede.name,
    address: sede.address,
    hours: sede.hours,
    latitude: sede.latitude == null ? "" : String(sede.latitude),
    longitude: sede.longitude == null ? "" : String(sede.longitude),
  };
}

function SedeMapPreview({ latitude, longitude }: { latitude: string; longitude: string }) {
  const parsedLatitude = latitude.trim() ? parseCoordinate(latitude) : null;
  const parsedLongitude = longitude.trim() ? parseCoordinate(longitude) : null;
  const map =
    parsedLatitude !== null && parsedLongitude !== null
      ? areaMapUrls(parsedLatitude, parsedLongitude)
      : null;
  const coordinateHint =
    !latitude.trim() && !longitude.trim()
      ? "Completá latitud y longitud para ver la ubicación en el mapa."
      : !map
        ? "Esas coordenadas no se pueden ubicar. Usá decimal, por ejemplo -29.433, o grados, por ejemplo 29°25'58.9\"S."
        : null;
  if (map) {
    return (
      <div className="min-w-0">
        <iframe
          key={map.embed}
          title="Vista previa de la sede en el mapa"
          src={map.embed}
          loading="lazy"
          className="h-56 w-full rounded-md border border-[var(--border)] sm:h-64"
        />
        <p className="mt-1 text-xs text-[var(--muted)]">
          ©{" "}
          <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
            OpenStreetMap
          </a>{" "}
          ·{" "}
          <a className="underline" href={map.open} target="_blank" rel="noopener noreferrer">
            Abrir mapa
          </a>
        </p>
      </div>
    );
  }
  return (
    <div className="flex min-h-28 items-center justify-center rounded-md border border-dashed border-[var(--border)] p-4 text-center text-[13px] text-[var(--muted)]">
      {coordinateHint}
    </div>
  );
}

export function AreaCatalogForm({
  area,
  sedes = [],
  accounts,
  suggestion = null,
  storageReady,
}: {
  area?: AreaRecord;
  sedes?: SedeRecord[];
  accounts: AccountOption[];
  suggestion?: AreaSuggestion | null;
  storageReady: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const formId = useId();
  const errorRef = useRef<HTMLParagraphElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const [removeSedeKey, setRemoveSedeKey] = useState<string | null>(null);
  const [name, setName] = useState(area?.name ?? suggestion?.name ?? "");
  const [kind, setKind] = useState(area?.kind ?? suggestion?.kind ?? "");
  const [need, setNeed] = useState(area?.need ?? suggestion?.need ?? "");
  const [summary, setSummary] = useState(area?.summary ?? "");
  const [accountId, setAccountId] = useState(area?.accountId ?? "");
  const [sedeItems, setSedeItems] = useState<SedeFormItem[]>(() =>
    sedes[0] ? [fromRecord(sedes[0])] : [],
  );

  const save = useCallback(async (previous: AreaWriteState, data: FormData) => {
    const hours = data.getAll("hours").map((value) => String(value));
    data.delete("hours");
    let parsed: SedeDraft[] = [];
    try {
      const raw = JSON.parse(String(data.get("sedes") ?? "[]")) as unknown;
      if (Array.isArray(raw)) parsed = raw as SedeDraft[];
    } catch {
      parsed = [];
    }
    data.set(
      "sedes",
      JSON.stringify(
        parsed.map((sede, index) => ({
          ...sede,
          hours: hours[index] ?? sede.hours ?? "",
        })),
      ),
    );
    return saveAreaCatalogAction(previous, data);
  }, []);

  const [state, onSubmit, pending] = usePreservedFormAction(save, {} as AreaWriteState);
  const errors = state.ok === false ? state.errors : undefined;
  const formError = state.ok === false ? state.error : null;
  const areaId = area?.id;
  // Tras guardar llega el área actualizada (prop nueva): ahí se toma de nuevo el punto de partida.
  const dirty = useFormDirty(formRef, area);
  const { guard, dialog } = useUnsavedGuard(dirty && !state.ok);

  useEffect(() => {
    if (state.ok === false) {
      errorRef.current?.scrollIntoView({ block: "center" });
      return;
    }
    if (!state.ok) return;
    toast.success("Área guardada");
    if (!areaId) {
      router.push(`/organizacion/${state.id}`);
    }
    router.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar el resultado del guardado
  }, [state]);

  function updateSede(key: string, patch: Partial<SedeDraft>) {
    setSedeItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }

  function confirmDelete() {
    if (!areaId || deleting) return;
    setDeleteError(null);
    startDelete(async () => {
      const result = await deleteAreaCatalogAction(areaId);
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }
      setDeleteOpen(false);
      toast.success("Área eliminada");
      router.push("/organizacion");
      router.refresh();
    });
  }

  const payload = sedeItems.map(({ key: _key, ...sede }) => sede);
  const fieldError = (key: string, id?: string) =>
    errors?.[key] ? <p id={id} role="alert" className="field-error">{errors[key]}</p> : null;

  return (
    <>
      <div className="max-w-3xl space-y-4 pb-6">
        <form ref={formRef} id={formId} onSubmit={onSubmit} className="min-w-0">
          {areaId ? <input type="hidden" name="areaId" value={areaId} /> : null}
          <input type="hidden" name="suggestionSlug" value={area ? "" : (suggestion?.slug ?? "")} />
          <input type="hidden" name="sedes" value={JSON.stringify(payload)} />
          <fieldset disabled={pending} className="min-w-0 space-y-4">
            {formError ? (
              <p ref={errorRef} role="alert" className="banner banner-danger">{formError}</p>
            ) : null}

            <section className="card">
              <div className="card-head">
                <h2 className="section-title">Datos del área</h2>
              </div>
              <div className="card-body grid min-w-0 gap-3 sm:grid-cols-2">
                <div className="col-span-full min-w-0">
                  <label className="field-label" htmlFor={`${formId}-name`}>Nombre</label>
                  <input
                    id={`${formId}-name`}
                    name="name"
                    value={name}
                    maxLength={160}
                    onChange={(event) => setName(event.target.value)}
                    className="input"
                    aria-invalid={Boolean(errors?.name)}
                    aria-describedby={errors?.name ? `${formId}-name-error` : undefined}
                  />
                  {fieldError("name", `${formId}-name-error`)}
                </div>
                <div className="min-w-0">
                  <label className="field-label" htmlFor={`${formId}-kind`} id={`${formId}-kind-label`}>Tipo</label>
                  <Select
                    id={`${formId}-kind`}
                    name="kind"
                    value={kind}
                    onChange={setKind}
                    aria-labelledby={`${formId}-kind-label`}
                    aria-invalid={Boolean(errors?.kind)}
                    placeholder="Elegí un tipo"
                    options={AREA_KINDS.map((item) => ({ value: item, label: item }))}
                  />
                  {fieldError("kind")}
                </div>
                <div className="min-w-0">
                  <label className="field-label" htmlFor={`${formId}-need`} id={`${formId}-need-label`}>Necesidad</label>
                  <Select
                    id={`${formId}-need`}
                    name="need"
                    value={need}
                    onChange={setNeed}
                    aria-labelledby={`${formId}-need-label`}
                    aria-invalid={Boolean(errors?.need)}
                    placeholder="Elegí una necesidad"
                    options={AREA_NEEDS.map((item) => ({ value: item, label: AREA_NEED_LABEL[item] }))}
                  />
                  {fieldError("need")}
                </div>
                <div className="col-span-full min-w-0 sm:col-span-1">
                  <label className="field-label" htmlFor={`${formId}-account`} id={`${formId}-account-label`}>Cuenta</label>
                  <Select
                    id={`${formId}-account`}
                    name="accountId"
                    value={accountId}
                    onChange={setAccountId}
                    aria-labelledby={`${formId}-account-label`}
                    aria-invalid={Boolean(errors?.accountId)}
                    options={[
                      { value: "", label: "Sin cuenta" },
                      ...accounts.map((item) => ({ value: item.id, label: item.name })),
                    ]}
                  />
                  {fieldError("accountId")}
                </div>
                <div className="col-span-full min-w-0">
                  <label className="field-label" htmlFor={`${formId}-summary`}>El área</label>
                  <textarea
                    id={`${formId}-summary`}
                    name="summary"
                    value={summary}
                    maxLength={2000}
                    onChange={(event) => setSummary(event.target.value)}
                    className="textarea min-h-28"
                    aria-invalid={Boolean(errors?.summary)}
                    aria-describedby={errors?.summary ? `${formId}-summary-error` : undefined}
                  />
                  {fieldError("summary", `${formId}-summary-error`)}
                </div>
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <h2 className="section-title">Portada</h2>
              </div>
              <div className="card-body">
                <div className="w-full max-w-[11rem]">
                  <CardImagePicker
                    id={`${formId}-cover`}
                    name="cover"
                    imageUrl={area?.coverUrl}
                    disabled={pending || !storageReady}
                  />
                </div>
                {!storageReady ? (
                  <p className="field-help">
                    Falta configurar el almacenamiento de imágenes. Podés guardar el texto; no se va a poder subir la portada.
                  </p>
                ) : null}
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <h2 className="section-title">Sede</h2>
                {sedeItems.length > 0 ? (
                  <button
                    type="button"
                    className="btn btn-danger-quiet btn-sm"
                    onClick={() => setRemoveSedeKey(sedeItems[0].key)}
                  >
                    Quitar sede
                  </button>
                ) : null}
              </div>
              <div className="card-body space-y-4">
                {errors?.sedes ? (
                  <p role="alert" className="banner banner-danger">{errors.sedes}</p>
                ) : null}
                {sedeItems.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 text-[13px] text-[var(--muted)]">
                      El área no tiene sede. Agregala para mostrar la dirección, los horarios y el mapa.
                    </p>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setSedeItems((current) => (current.length ? current : [emptySede()]))}
                    >
                      <IconPlus />
                      Agregar sede
                    </button>
                  </div>
                ) : null}
                {sedeItems.map((sede, index) => (
                  <div key={sede.key} className="min-w-0 space-y-4">
                    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                      <div className="min-w-0">
                        <label className="field-label" htmlFor={`${formId}-sede-${index}-name`}>Nombre de la sede</label>
                        <input
                          id={`${formId}-sede-${index}-name`}
                          value={sede.name}
                          maxLength={120}
                          disabled={pending}
                          onChange={(event) => updateSede(sede.key, { name: event.target.value })}
                          className="input"
                          aria-invalid={Boolean(errors?.[`sedes.${index}.name`])}
                        />
                        {fieldError(`sedes.${index}.name`)}
                      </div>
                      <div className="min-w-0">
                        <label className="field-label" htmlFor={`${formId}-sede-${index}-address`}>Dirección</label>
                        <input
                          id={`${formId}-sede-${index}-address`}
                          value={sede.address}
                          maxLength={300}
                          disabled={pending}
                          onChange={(event) => updateSede(sede.key, { address: event.target.value })}
                          className="input"
                          aria-invalid={Boolean(errors?.[`sedes.${index}.address`])}
                        />
                        {fieldError(`sedes.${index}.address`)}
                      </div>
                    </div>

                    <div className="border-t border-[var(--border-soft)] pt-3">
                      <SedeHoursField
                        id={`${formId}-sede-${index}-hours`}
                        initial={sede.hours}
                        disabled={pending}
                        error={errors?.[`sedes.${index}.hours`]}
                      />
                    </div>

                    <div className="space-y-3 border-t border-[var(--border-soft)] pt-3">
                      <div>
                        <h3 className="text-[13px] font-medium text-[var(--foreground)]">Ubicación en el mapa</h3>
                        <p className="text-xs text-[var(--muted)]">Las coordenadas del lugar, en decimal o en grados.</p>
                      </div>
                      <div className="grid min-w-0 grid-cols-2 gap-3 sm:max-w-md">
                        {(["latitude", "longitude"] as const).map((field) => (
                          <div key={field} className="min-w-0">
                            <label className="field-label" htmlFor={`${formId}-sede-${index}-${field}`}>
                              {field === "latitude" ? "Latitud" : "Longitud"}
                            </label>
                            <input
                              id={`${formId}-sede-${index}-${field}`}
                              inputMode="decimal"
                              value={sede[field]}
                              disabled={pending}
                              onChange={(event) => updateSede(sede.key, { [field]: event.target.value })}
                              className="input"
                              aria-invalid={Boolean(errors?.[`sedes.${index}.${field}`])}
                            />
                            {fieldError(`sedes.${index}.${field}`)}
                          </div>
                        ))}
                      </div>
                      <SedeMapPreview latitude={sede.latitude} longitude={sede.longitude} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </fieldset>
        </form>

        {areaId ? (
          <section className="card">
            <div className="card-head">
              <h2 className="section-title">Eliminar</h2>
            </div>
            <div className="card-body flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 text-[13px] text-[var(--muted)]">
                El área deja de aparecer en el catálogo del sitio. No se puede deshacer. Solo se elimina si no tiene
                trámites, destacados, eventos en la Agenda ni solicitudes recibidas.
              </p>
              <button
                type="button"
                className="btn btn-danger-quiet"
                disabled={pending}
                onClick={() => {
                  setDeleteError(null);
                  setDeleteOpen(true);
                }}
              >
                Eliminar área
              </button>
            </div>
          </section>
        ) : null}
      </div>

      <div className="savebar justify-start">
        <div className="flex w-full max-w-3xl flex-wrap justify-end gap-2 max-sm:[&>*]:flex-1">
          <PendingLink
            href="/organizacion"
            className="btn btn-ghost"
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dirty) return;
              event.preventDefault();
              guard(() => router.push("/organizacion"));
            }}
          >
            Cancelar
          </PendingLink>
          <button type="submit" form={formId} className="btn btn-primary" disabled={pending}>
            <PendingLabel pending={pending} idle="Guardar" busyLabel="Guardando…" />
          </button>
        </div>
      </div>

      {dialog}
      <ConfirmDeleteDialog
        open={removeSedeKey !== null}
        onClose={() => setRemoveSedeKey(null)}
        onConfirm={() => {
          setSedeItems((current) => current.filter((item) => item.key !== removeSedeKey));
          setRemoveSedeKey(null);
        }}
        title="Quitar sede"
        description="Se borran del formulario la dirección, los horarios y la ubicación. El cambio se aplica cuando guardás el área."
        confirmButtonText="Quitar"
        pendingButtonText="Quitando…"
        titleId="confirm-remove-sede-title"
      />
      <ConfirmDeleteDialog
        open={deleteOpen}
        onClose={() => { if (!deleting) setDeleteOpen(false); }}
        onConfirm={confirmDelete}
        title="Eliminar área"
        description={area ? <>Se eliminará <strong>{area.name}</strong> del catálogo del sitio. Esta acción no se puede deshacer.</> : undefined}
        pending={deleting}
        error={deleteError}
        portalContainerId="dashboard-main"
      />
    </>
  );
}
