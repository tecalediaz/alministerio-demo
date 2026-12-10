"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createTramiteAction,
  setTramitePublishedAction,
  updateTramiteAction,
  type SiteTramiteDTO,
  type TramiteActionState,
} from "@/app/actions/tramites";
import { AreaDraftBoundary } from "@/components/areas/area-draft-boundary";
import { useFormDirty } from "@/components/areas/use-form-dirty";
import { PendingLabel } from "@/components/button-spinner";
import { CardImagePicker } from "@/components/card-image-picker";
import { Select } from "@/components/select";
import { TramiteFormBuilder } from "@/components/tramites/tramite-form-builder";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
import { useUnsavedGuard } from "@/components/use-unsaved-guard";
import { TRAMITE_COPY_MAX, TRAMITE_SLUG_MAX, TRAMITE_TITLE_MAX, slugifyTramite } from "@/lib/site-tramites";
import { REGISTRATION_OPENS_MISSING, registrationDefaultFields, registrationScheduleError, tramiteKinds, tramiteKindLabels, type ManagedTramiteKind } from "@/lib/tramite-kinds";
import { ActivitySchedule } from "./activity-schedule";
import { RegistrationConfig } from "./registration-config";
import { TramiteTypeConfig } from "./tramite-type-config";

const KIND_HELP: Record<ManagedTramiteKind, string> = {
  form: "La persona completa los campos que definas y el área recibe la solicitud.",
  inscripcion: "Lugares con cupo, una inscripción por DNI, con apertura y cierre programables.",
  turnos: "La persona reserva una de las fechas que cargues, cada una con lugar y cupo.",
  documentos: "Archivos PDF o imágenes para descargar. No recibe envíos.",
};

export function TramiteEditor({
  item,
  storageReady,
  areaOptions,
  cancelHref,
  onCancel,
}: {
  item?: SiteTramiteDTO;
  storageReady: boolean;
  areaOptions: { slug: string; name: string }[];
  /** Alta: adónde vuelve "Cancelar". */
  cancelHref?: string;
  /** Edición: "Cancelar" descarta lo escrito y cierra el editor. */
  onCancel?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const action = item ? updateTramiteAction : createTramiteAction;
  const [savedVersion, setSavedVersion] = useState(0);
  const savePreservingDraft = useCallback(
    async (previous: TramiteActionState, data: FormData) => {
      const result = await action(previous, data);
      if (result.ok) setSavedVersion((version) => version + 1);
      return result;
    },
    [action],
  );
  const [state, formAction, pending] = usePreservedFormAction(savePreservingDraft, {} as TramiteActionState);
  const [title, setTitle] = useState(item?.title ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(item?.slug));
  const [publishPending, startPublish] = useTransition();
  const [fieldCount, setFieldCount] = useState(item?.formFields.length ?? 0);
  const [kind, setKind] = useState<ManagedTramiteKind | null>((item?.kind as ManagedTramiteKind) ?? null);
  const [registrationFieldCount, setRegistrationFieldCount] = useState(item?.kind === "inscripcion" ? item.formFields.length : 3);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const dirty = useFormDirty(formRef, savedVersion);
  const { guard, dialog } = useUnsavedGuard(dirty);
  const canSave = Boolean(kind && (kind === "form" ? fieldCount > 0 : kind === "inscripcion" ? registrationFieldCount > 0 : true));
  const blockedReason = !kind
    ? "Elegí un tipo de trámite para continuar."
    : !canSave
      ? "Agregá al menos un campo al formulario para poder guardar."
      : null;

  const itemId = item?.id;
  // La acción revalida la ruta: la pantalla se actualiza sola, sin `router.refresh()`.
  useEffect(() => {
    if (state.ok && state.id && !itemId) router.push(`/tramites/${state.id}`);
    if (state.ok && itemId) toastRef.current.success("Cambios guardados");
  }, [state, itemId, router]);

  /** "Programar apertura/cierre" activado sin fecha: se avisa antes de enviar. */
  function registrationProblem(form: HTMLFormElement): string | null {
    if (kind !== "inscripcion") return null;
    const field = form.querySelector<HTMLInputElement>('fieldset:not([disabled]) input[name="typeConfig"]');
    if (!field) return null;
    try {
      return registrationScheduleError((JSON.parse(field.value) as { registration?: unknown }).registration);
    } catch {
      return REGISTRATION_OPENS_MISSING;
    }
  }

  function onTitleChange(value: string) {
    setTitle(value);
    if (!slugTouched) setSlug(slugifyTramite(value));
  }

  function togglePublished() {
    if (!item) return;
    startPublish(async () => {
      try {
        const res = await setTramitePublishedAction(item.id, !item.published);
        if (res.error) {
          toast.error(res.error);
          return;
        }
        toast.success(item.published ? "Trámite despublicado" : "Trámite publicado");
      } catch {
        toast.error("No se pudo actualizar la publicación. Probá de nuevo.");
      }
    });
  }

  const imageRequired = !item?.imageUrl;
  const busy = pending || publishPending;

  return (
    <AreaDraftBoundary savedVersion={savedVersion}>
      <form
        ref={formRef}
        onSubmit={(event) => {
          if (!canSave) {
            event.preventDefault();
            return;
          }
          const problem = registrationProblem(event.currentTarget);
          setScheduleError(problem);
          if (problem) {
            event.preventDefault();
            return;
          }
          formAction(event);
        }}
      >
        {item ? <input type="hidden" name="id" value={item.id} /> : null}
        <input type="hidden" name="kind" value={kind ?? ""} />

        <div className="max-w-3xl space-y-3 pb-4">
          {!item ? (
            <section className="card overflow-hidden">
              <div className="card-head">
                <h2 className="section-title" id={`${formId}-kind-label`}>Tipo de trámite</h2>
              </div>
              <div className="card-body">
                <p className="field-help mt-0">
                  {kind ? "Podés cambiarlo hasta guardar. Después el tipo queda fijo." : "Elegí qué va a hacer la persona en el sitio. Después de guardar, el tipo queda fijo."}
                </p>
                <div role="radiogroup" aria-labelledby={`${formId}-kind-label`} className="mt-2 grid gap-2 sm:grid-cols-2">
                  {tramiteKinds.map((value) => {
                    const checked = kind === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        disabled={busy}
                        onClick={() => setKind(value)}
                        className={`flex min-w-0 items-start gap-2.5 rounded-md border p-3 text-left transition-colors disabled:opacity-60 ${
                          checked
                            ? "border-[var(--accent)] bg-[var(--accent-bg)]"
                            : "border-[var(--border)] hover:bg-[var(--muted-bg)]"
                        }`}
                      >
                        <span
                          aria-hidden
                          className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border ${
                            checked ? "border-[var(--accent)]" : "border-[var(--border)] bg-[var(--card)]"
                          }`}
                        >
                          {checked ? <span className="size-2 rounded-full bg-[var(--accent)]" /> : null}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{tramiteKindLabels[value]}</span>
                          <span className="mt-0.5 block text-[13px] text-[var(--muted)]">{KIND_HELP[value]}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          ) : null}

          {kind ? (
            <>
              <section className="card overflow-hidden">
                <div className="card-head">
                  <h2 className="section-title">Datos generales</h2>
                </div>
                <div className="card-body grid min-w-0 gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
                  <div className="min-w-0 max-sm:max-w-[9rem]">
                    <label htmlFor={`${formId}-image`} className="field-label">
                      Foto de la tarjeta
                    </label>
                    <CardImagePicker
                      id={`${formId}-image`}
                      imageUrl={item?.imageUrl}
                      required={imageRequired}
                      disabled={pending || !storageReady}
                    />
                    <p className="field-help">{imageRequired ? "Obligatoria. Vertical, 3:4." : "Vertical, 3:4."}</p>
                  </div>
                  <div className="grid min-w-0 content-start gap-3">
                    {!storageReady ? (
                      <p className="banner banner-warning">
                        {imageRequired
                          ? "Falta configurar R2. La foto es obligatoria y no se puede subir hasta que esté el almacenamiento."
                          : "Falta configurar R2. Podés guardar el texto; no se va a poder cambiar la foto."}
                      </p>
                    ) : null}
                    <Field label="Título" htmlFor={`${formId}-title`}>
                      <input
                        id={`${formId}-title`}
                        name="title"
                        required
                        maxLength={TRAMITE_TITLE_MAX}
                        value={title}
                        onChange={(event) => onTitleChange(event.target.value)}
                        disabled={pending}
                        className="input"
                      />
                    </Field>
                    <Field
                      label="Enlace"
                      htmlFor={`${formId}-slug`}
                      help={<span className="break-all">Dirección en el sitio: /tramites/{slug || "…"}</span>}
                    >
                      <input
                        id={`${formId}-slug`}
                        name="slug"
                        required
                        maxLength={TRAMITE_SLUG_MAX}
                        value={slug}
                        onChange={(event) => {
                          setSlugTouched(true);
                          setSlug(slugifyTramite(event.target.value));
                        }}
                        disabled={pending}
                        className="input"
                      />
                    </Field>
                    <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
                      <Field label="Área responsable" htmlFor={`${formId}-area`}>
                        <Select
                          id={`${formId}-area`}
                          name="areaSlug"
                          required
                          defaultValue={item?.areaSlug ?? areaOptions[0]?.slug ?? ""}
                          disabled={pending}
                          options={areaOptions.map((area) => ({ value: area.slug, label: area.name }))}
                        />
                      </Field>
                      <Field label="Posición" htmlFor={`${formId}-sort`} help="Orden en el sitio.">
                        <input
                          id={`${formId}-sort`}
                          name="sortOrder"
                          type="number"
                          min={0}
                          max={9999}
                          defaultValue={item?.sortOrder ?? 0}
                          disabled={pending}
                          className="input"
                        />
                      </Field>
                    </div>
                  </div>
                  <div className="grid min-w-0 gap-3 sm:col-span-2">
                    <Field label="Qué es" htmlFor={`${formId}-summary`} help="Explicación breve que se muestra en el sitio.">
                      <textarea
                        id={`${formId}-summary`}
                        name="summary"
                        required
                        minLength={1}
                        maxLength={TRAMITE_COPY_MAX}
                        defaultValue={item?.summary ?? ""}
                        disabled={pending}
                        rows={3}
                        className="textarea"
                      />
                    </Field>
                    <Field label="Quién puede acceder" htmlFor={`${formId}-who`} className="sm:max-w-xs">
                      <Select
                        id={`${formId}-who`}
                        name="who"
                        defaultValue={item?.who ?? ""}
                        disabled={pending}
                        options={[
                          { value: "", label: "No especificar" },
                          { value: "Público general", label: "Público general" },
                          ...(item?.who && item.who !== "Público general" ? [{ value: item.who, label: item.who }] : []),
                        ]}
                      />
                    </Field>
                    <input type="hidden" name="how" value={item?.how ?? ""} />
                    <Field label="Requisitos" htmlFor={`${formId}-requirements`} help="Uno por línea." optional>
                      <textarea
                        id={`${formId}-requirements`}
                        name="requirements"
                        maxLength={TRAMITE_COPY_MAX}
                        defaultValue={item?.requirements ?? ""}
                        disabled={pending}
                        rows={3}
                        className="textarea"
                      />
                    </Field>
                    <Field label="Notas" htmlFor={`${formId}-notes`} optional>
                      <textarea
                        id={`${formId}-notes`}
                        name="notes"
                        maxLength={TRAMITE_COPY_MAX}
                        defaultValue={item?.notes ?? ""}
                        disabled={pending}
                        rows={3}
                        className="textarea"
                      />
                    </Field>
                  </div>
                </div>
              </section>

              <ActivitySchedule initial={item?.typeConfig.activitySchedule} pending={pending} />

              {/* Cada tipo conserva su configuración montada; solo la del tipo elegido se envía. */}
              <fieldset disabled={pending || kind !== "inscripcion"} className={kind === "inscripcion" ? "min-w-0 space-y-3" : "hidden"}>
                <RegistrationConfig initial={item?.typeConfig.registration} count={item?.registrationCount ?? 0} pending={pending || kind !== "inscripcion"} />
                <TramiteFormBuilder
                  idPrefix="inscripcion-form"
                  name="formFields"
                  initialFields={item?.kind === "inscripcion" ? item.formFields : registrationDefaultFields}
                  onFieldCountChange={setRegistrationFieldCount}
                />
              </fieldset>
              <fieldset disabled={pending || kind !== "form"} className={kind === "form" ? "min-w-0" : "hidden"}>
                <TramiteFormBuilder
                  key={item?.id ?? "new"}
                  name="formFields"
                  initialFields={item?.formFields ?? []}
                  onFieldCountChange={setFieldCount}
                />
              </fieldset>
              {(["turnos", "documentos"] as const).map((configKind) => (
                <fieldset key={configKind} disabled={pending || kind !== configKind} className={kind === configKind ? "min-w-0" : "hidden"}>
                  <TramiteTypeConfig
                    key={`${configKind}-${item?.typeConfig.documents.map((d) => d.id ?? d.url).join(",") ?? "new"}`}
                    kind={configKind}
                    initial={item?.kind === configKind ? item.typeConfig : undefined}
                    counts={item?.bookingCounts}
                    pending={pending || kind !== configKind}
                  />
                </fieldset>
              ))}

              <fieldset disabled={kind === "documentos" || pending} className={kind === "documentos" ? "hidden" : "card min-w-0 overflow-hidden"}>
                <div className="card-head">
                  <h2 className="section-title">Avisos</h2>
                </div>
                <div className="card-body">
                  <div className="sm:max-w-md">
                    <label htmlFor={`${formId}-notification-email`} className="field-label">
                      Correo para avisos de resultados
                    </label>
                    <input
                      id={`${formId}-notification-email`}
                      name="notificationEmail"
                      type="email"
                      maxLength={254}
                      required={item?.published ?? false}
                      defaultValue={item?.notificationEmail ?? ""}
                      disabled={pending}
                      aria-describedby={`${formId}-notification-email-hint`}
                      className="input"
                    />
                    <p id={`${formId}-notification-email-hint`} className="field-help">
                      Privado, no se muestra en el sitio. El área recibe acá cada envío nuevo. Hace falta para publicar.
                    </p>
                  </div>
                </div>
              </fieldset>
            </>
          ) : null}

          {scheduleError || state.error ? (
            <p className="banner banner-danger" role="alert">
              {scheduleError ?? state.error}
            </p>
          ) : null}
        </div>

        <div className="savebar">
          {blockedReason ? (
            <p className="min-w-0 flex-1 basis-full text-[13px] text-[var(--muted)] sm:basis-0" role="status">
              {blockedReason}
            </p>
          ) : null}
          {onCancel ? (
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => guard(onCancel)}>
              Cancelar
            </button>
          ) : cancelHref ? (
            <Link
              href={cancelHref}
              className="btn btn-ghost"
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dirty) return;
                event.preventDefault();
                guard(() => router.push(cancelHref));
              }}
            >
              Cancelar
            </Link>
          ) : null}
          {item ? (
            <button type="button" className="btn btn-secondary" disabled={busy} aria-busy={publishPending} onClick={togglePublished}>
              <PendingLabel
                pending={publishPending}
                idle={item.published ? "Despublicar" : "Publicar"}
                busyLabel={item.published ? "Despublicando…" : "Publicando…"}
                variant="muted"
              />
            </button>
          ) : null}
          <button id="tramite-save" type="submit" disabled={busy || !canSave} className="btn btn-primary">
            <PendingLabel pending={pending} idle="Guardar" busyLabel="Guardando…" />
          </button>
        </div>
      </form>
      {dialog}
    </AreaDraftBoundary>
  );
}
