"use client";

import { useCallback, useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAreaCatalogAction, saveAreaCatalogAction } from "@/app/actions/areas-catalog";
import { CardImagePicker } from "@/components/card-image-picker";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { PendingLabel } from "@/components/button-spinner";
import { Select } from "@/components/select";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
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
import {
  btnGhost,
  btnPrimary,
  cardClass,
  formFullWidthClass,
  formGridClass,
  inputClass,
  labelClass,
  textareaClass,
} from "@/lib/ui/styles";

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
      ? "Completá latitud y longitud para previsualizar la ubicación."
      : !map
        ? "Esas coordenadas no se pueden ubicar. Usá decimal, por ejemplo -29.433, o grados, por ejemplo 29°25'58.9\"S."
        : null;
  if (map) {
    return (
      <>
        <iframe
          key={map.embed}
          title="Previsualización de la sede del área"
          src={map.embed}
          loading="lazy"
          className="h-64 w-full rounded-2xl border border-[var(--border)]"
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
    );
  }
  return (
    <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted)]">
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
  const formId = useId();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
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
  const areaId = area?.id;

  useEffect(() => {
    if (!state.ok) return;
    if (!areaId) {
      router.push(`/organizacion/${state.id}`);
    }
    router.refresh();
  }, [state, areaId, router]);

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
      router.push("/organizacion");
      router.refresh();
    });
  }

  const payload = sedeItems.map(({ key: _key, ...sede }) => sede);

  return (
    <>
      <form onSubmit={onSubmit} className={`${cardClass} mt-8 min-w-0`}>
        {areaId ? <input type="hidden" name="areaId" value={areaId} /> : null}
        <input type="hidden" name="suggestionSlug" value={area ? "" : (suggestion?.slug ?? "")} />
        <input type="hidden" name="sedes" value={JSON.stringify(payload)} />
        <fieldset disabled={pending} className="min-w-0 divide-y divide-[var(--border)]">
          <section className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_14rem] 2xl:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
            <div className="w-full max-w-[12rem] lg:order-2 lg:max-w-none">
              <p className={labelClass}>Portada</p>
              <div className="mt-2">
                <CardImagePicker
                  id={`${formId}-cover`}
                  name="cover"
                  imageUrl={area?.coverUrl}
                  disabled={pending || !storageReady}
                />
              </div>
              {!storageReady ? (
                <p className="mt-2 text-sm text-[var(--muted)]">
                  Falta configurar el almacenamiento de imágenes. Podés guardar el texto; no se va a poder subir la portada.
                </p>
              ) : null}
            </div>
            <div className="@container min-w-0">
              <div className={formGridClass}>
                <div className={formFullWidthClass}>
                  <label className={labelClass} htmlFor={`${formId}-name`}>Nombre</label>
                  <input
                    id={`${formId}-name`}
                    name="name"
                    value={name}
                    maxLength={160}
                    onChange={(event) => setName(event.target.value)}
                    className={`mt-2 ${inputClass}`}
                    aria-invalid={Boolean(errors?.name)}
                    aria-describedby={errors?.name ? `${formId}-name-error` : undefined}
                  />
                  {errors?.name ? (
                    <p id={`${formId}-name-error`} className="mt-2 text-sm text-[var(--destructive)]">{errors.name}</p>
                  ) : null}
                </div>
                <div>
                  <label className={labelClass} htmlFor={`${formId}-kind`} id={`${formId}-kind-label`}>Tipo</label>
                  <Select
                    id={`${formId}-kind`}
                    name="kind"
                    className="mt-2"
                    value={kind}
                    onChange={setKind}
                    aria-labelledby={`${formId}-kind-label`}
                    aria-invalid={Boolean(errors?.kind)}
                    placeholder="Elegí un tipo"
                    options={AREA_KINDS.map((item) => ({ value: item, label: item }))}
                  />
                  {errors?.kind ? (
                    <p className="mt-2 text-sm text-[var(--destructive)]">{errors.kind}</p>
                  ) : null}
                </div>
                <div>
                  <label className={labelClass} htmlFor={`${formId}-need`} id={`${formId}-need-label`}>Necesidad</label>
                  <Select
                    id={`${formId}-need`}
                    name="need"
                    className="mt-2"
                    value={need}
                    onChange={setNeed}
                    aria-labelledby={`${formId}-need-label`}
                    aria-invalid={Boolean(errors?.need)}
                    placeholder="Elegí una necesidad"
                    options={AREA_NEEDS.map((item) => ({ value: item, label: AREA_NEED_LABEL[item] }))}
                  />
                  {errors?.need ? (
                    <p className="mt-2 text-sm text-[var(--destructive)]">{errors.need}</p>
                  ) : null}
                </div>
                <div>
                  <label className={labelClass} htmlFor={`${formId}-account`} id={`${formId}-account-label`}>Cuenta</label>
                  <Select
                    id={`${formId}-account`}
                    name="accountId"
                    className="mt-2"
                    value={accountId}
                    onChange={setAccountId}
                    aria-labelledby={`${formId}-account-label`}
                    aria-invalid={Boolean(errors?.accountId)}
                    options={[
                      { value: "", label: "Sin cuenta" },
                      ...accounts.map((item) => ({ value: item.id, label: item.name })),
                    ]}
                  />
                  {errors?.accountId ? (
                    <p className="mt-2 text-sm text-[var(--destructive)]">{errors.accountId}</p>
                  ) : null}
                </div>
                <div className={formFullWidthClass}>
                  <label className={labelClass} htmlFor={`${formId}-summary`}>El área</label>
                  <textarea
                    id={`${formId}-summary`}
                    name="summary"
                    value={summary}
                    maxLength={2000}
                    onChange={(event) => setSummary(event.target.value)}
                    className={`mt-2 ${textareaClass}`}
                    aria-invalid={Boolean(errors?.summary)}
                    aria-describedby={errors?.summary ? `${formId}-summary-error` : undefined}
                  />
                  {errors?.summary ? (
                    <p id={`${formId}-summary-error`} className="mt-2 text-sm text-[var(--destructive)]">{errors.summary}</p>
                  ) : null}
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--foreground)]">Sedes</h2>
              {sedeItems.length === 0 ? (
                <button type="button" className={btnPrimary} onClick={() => setSedeItems((current) => (current.length ? current : [emptySede()]))}>
                  Agregar sede
                </button>
              ) : null}
            </div>
            {errors?.sedes ? (
              <p role="alert" className="text-sm text-[var(--destructive)]">{errors.sedes}</p>
            ) : null}
            {sedeItems.map((sede, index) => (
              <div key={sede.key} className="rounded-2xl border border-[var(--border)] p-4 sm:p-5">
                <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,.8fr)]">
                  <div className="@container min-w-0">
                    <div className={formGridClass}>
                      <div>
                        <label className={labelClass} htmlFor={`${formId}-sede-${index}-name`}>Nombre de la sede</label>
                        <input
                          id={`${formId}-sede-${index}-name`}
                          value={sede.name}
                          maxLength={120}
                          onChange={(event) => updateSede(sede.key, { name: event.target.value })}
                          className={`mt-2 ${inputClass}`}
                          aria-invalid={Boolean(errors?.[`sedes.${index}.name`])}
                        />
                        {errors?.[`sedes.${index}.name`] ? (
                          <p className="mt-2 text-sm text-[var(--destructive)]">{errors[`sedes.${index}.name`]}</p>
                        ) : null}
                      </div>
                      <div className={formFullWidthClass}>
                        <label className={labelClass} htmlFor={`${formId}-sede-${index}-address`}>Dirección</label>
                        <input
                          id={`${formId}-sede-${index}-address`}
                          value={sede.address}
                          maxLength={300}
                          onChange={(event) => updateSede(sede.key, { address: event.target.value })}
                          className={`mt-2 ${inputClass}`}
                          aria-invalid={Boolean(errors?.[`sedes.${index}.address`])}
                        />
                        {errors?.[`sedes.${index}.address`] ? (
                          <p className="mt-2 text-sm text-[var(--destructive)]">{errors[`sedes.${index}.address`]}</p>
                        ) : null}
                      </div>
                      <SedeHoursField
                        id={`${formId}-sede-${index}-hours`}
                        initial={sede.hours}
                        disabled={pending}
                        error={errors?.[`sedes.${index}.hours`]}
                      />
                      {(["latitude", "longitude"] as const).map((field) => (
                        <div key={field}>
                          <label className={labelClass} htmlFor={`${formId}-sede-${index}-${field}`}>
                            {field === "latitude" ? "Latitud" : "Longitud"}
                          </label>
                          <input
                            id={`${formId}-sede-${index}-${field}`}
                            inputMode="decimal"
                            value={sede[field]}
                            onChange={(event) => updateSede(sede.key, { [field]: event.target.value })}
                            className={`mt-2 ${inputClass}`}
                            aria-invalid={Boolean(errors?.[`sedes.${index}.${field}`])}
                          />
                          {errors?.[`sedes.${index}.${field}`] ? (
                            <p className="mt-2 text-sm text-[var(--destructive)]">{errors[`sedes.${index}.${field}`]}</p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="min-w-0 self-start xl:sticky xl:top-4">
                    <SedeMapPreview latitude={sede.latitude} longitude={sede.longitude} />
                  </div>
                </div>
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => setSedeItems((current) => current.filter((item) => item.key !== sede.key))}
                  >
                    Quitar sede
                  </button>
                </div>
              </div>
            ))}
          </section>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] p-5 sm:px-6">
          <div className="min-w-0 flex-1">
            {state.ok === false && state.error ? (
              <p role="alert" className="text-sm text-[var(--destructive)]">{state.error}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {areaId ? (
              <button type="button" className={btnGhost} onClick={() => { setDeleteError(null); setDeleteOpen(true); }}>
                Eliminar área
              </button>
            ) : null}
            <button type="submit" className={btnPrimary} disabled={pending}>
              <PendingLabel pending={pending} idle="Guardar" busyLabel="Guardando…" />
            </button>
          </div>
        </div>
      </form>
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
