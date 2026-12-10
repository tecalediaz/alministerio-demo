"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import {AreaDraftBoundary} from "@/components/areas/area-draft-boundary";
import { CardImagePicker } from "@/components/card-image-picker";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
import {
  createTramiteAction,
  setTramitePublishedAction,
  updateTramiteAction,
  type SiteTramiteDTO,
  type TramiteActionState,
} from "@/app/actions/tramites";
import { PendingLabel } from "@/components/button-spinner";
import { TramiteFormBuilder } from "@/components/tramites/tramite-form-builder";
import {
  TRAMITE_COPY_MAX,
  TRAMITE_SLUG_MAX,
  TRAMITE_TITLE_MAX,
  slugifyTramite,
} from "@/lib/site-tramites";
import { Select } from "@/components/select";
import { btnPrimary, btnSecondary, inputClass, panelClass, textareaClass, formGridClass, formWideFieldClass } from "@/lib/ui/styles";

import { registrationDefaultFields, tramiteKinds, tramiteKindLabels, type ManagedTramiteKind } from "@/lib/tramite-types";
import { ActivitySchedule } from "./activity-schedule";
import { RegistrationConfig } from "./registration-config";
import { TramiteTypeConfig } from "./tramite-type-config";

const compactTextareaClass = textareaClass.replace("min-h-[6.5rem]", "h-10 min-h-10").replace("py-3", "py-2");

export function TramiteEditor({
  item,
  storageReady,
  areaOptions,
}: {
  item?: SiteTramiteDTO;
  storageReady: boolean;
  areaOptions: { slug: string; name: string }[];
}) {
  const router = useRouter();
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const action = item ? updateTramiteAction : createTramiteAction;
  const [savedVersion,setSavedVersion]=useState(0);
  const savePreservingDraft=useCallback(async(previous:TramiteActionState,data:FormData)=>{
    const result=await action(previous,data);
    if(result.ok)setSavedVersion(version=>version+1);
    return result;
  },[action]);
  const [state, formAction, pending] = usePreservedFormAction(
    savePreservingDraft,
    {} as TramiteActionState,
  );
  const [title, setTitle] = useState(item?.title ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(item?.slug));
  const [publishPending, startPublish] = useTransition();
  const [publishError, setPublishError] = useState<string | null>(null);
  const [fieldCount, setFieldCount] = useState(item?.formFields.length ?? 0);
  const [kind, setKind] = useState<ManagedTramiteKind | null>((item?.kind as ManagedTramiteKind) ?? null);
  const [registrationFieldCount, setRegistrationFieldCount] = useState(item?.kind === "inscripcion" ? item.formFields.length : 3);
  const canSave = Boolean(kind && (kind === "form" ? fieldCount > 0 : kind === "inscripcion" ? registrationFieldCount > 0 : true));

  const itemId = item?.id;
  useEffect(() => {
    if (state.ok && state.id && !itemId) {
      router.push(`/tramites/${state.id}`);
      router.refresh();
    }
    if (state.ok && itemId) {
      router.refresh();
    }
  }, [state, itemId, router]);

  function onTitleChange(value: string) {
    setTitle(value);
    if (!slugTouched) setSlug(slugifyTramite(value));
  }

  const imageRequired = !item?.imageUrl;

  return (
    <AreaDraftBoundary savedVersion={savedVersion}><form
      ref={formRef}
      className="space-y-8"
      onSubmit={(event) => {
        if (!canSave) { event.preventDefault(); return; }
        formAction(event);
      }}
    >
      {item ? <input type="hidden" name="id" value={item.id} /> : null}

      <input type="hidden" name="kind" value={kind ?? ""} />
      {!item ? <section className={`${panelClass} @container`} aria-label="Tipo de trámite">
        <div aria-hidden={!!kind} className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${kind ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`}>
          <div className="min-h-0 overflow-hidden"><h2 className="pb-4 font-semibold">¿Qué trámite querés crear?</h2></div>
        </div>
        <div className="grid grid-cols-2 gap-3 @min-[46rem]:grid-cols-4">{tramiteKinds.map(value => <button key={value} type="button" disabled={pending || publishPending} aria-pressed={kind === value} className={`${btnSecondary} w-full min-w-0 px-3 ${kind === value ? "text-[var(--accent)]" : ""}`} onClick={() => setKind(value)}>{tramiteKindLabels[value]}</button>)}</div>
      </section> : null}
      {kind ? <section className={panelClass}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_14rem] 2xl:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <div className="w-full max-w-[12rem] lg:order-2 lg:max-w-none lg:rounded-2xl lg:border lg:border-[var(--border)] lg:p-5">
            <label
              htmlFor={`${formId}-image`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Foto de la tarjeta
            </label>
            {!storageReady ? (
              <p className="mt-2 text-sm text-[var(--muted)]">
                {imageRequired
                  ? "Falta configurar R2. La foto es obligatoria y no se puede subir hasta que esté el almacenamiento."
                  : "Falta configurar R2. Podés guardar el texto; no se va a poder cambiar la foto."}
              </p>
            ) : null}
            <div className="mt-1.5 w-full">
              <CardImagePicker
                id={`${formId}-image`}
                imageUrl={item?.imageUrl}
                required={imageRequired}
                disabled={pending || !storageReady}
              />
            </div>
          </div>
        <div className="@container min-w-0"><div className={formGridClass}>
          <div>
            <label
              htmlFor={`${formId}-title`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Título
            </label>
            <input
              id={`${formId}-title`}
              name="title"
              required
              maxLength={TRAMITE_TITLE_MAX}
              value={title}
              onChange={(event) => onTitleChange(event.target.value)}
              disabled={pending}
              className={`mt-1.5 ${inputClass}`}
            />
          </div>
          <div>
            <label
              htmlFor={`${formId}-slug`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Enlace
            </label>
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
              className={`mt-1.5 ${inputClass}`}
            />
          </div>
          <div>
            <label
              htmlFor={`${formId}-area`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Área responsable
            </label>
            <Select
              id={`${formId}-area`}
              name="areaSlug"
              required
              defaultValue={
                item?.areaSlug ?? areaOptions[0]?.slug ?? ""
              }
              disabled={pending}
              className="mt-1.5"
              options={areaOptions.map((area) => ({
                value: area.slug,
                label: area.name,
              }))}
            />
          </div>
          <div>
            <label
              htmlFor={`${formId}-sort`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Posición
            </label>
            <input
              id={`${formId}-sort`}
              name="sortOrder"
              type="number"
              min={0}
              max={9999}
              defaultValue={item?.sortOrder ?? 0}
              disabled={pending}
              className={`mt-1.5 ${inputClass}`}
            />
          </div>
          <div className={formWideFieldClass}>
            <label
              htmlFor={`${formId}-summary`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Qué es
            </label>
            <textarea
              id={`${formId}-summary`}
              name="summary"
              required
              minLength={1}
              maxLength={TRAMITE_COPY_MAX}
              defaultValue={item?.summary ?? ""}
              disabled={pending}
              className={`mt-1.5 ${compactTextareaClass}`}
            />
          </div>
          <div className="min-w-0 @min-[64rem]:col-span-2">
            <label
              htmlFor={`${formId}-who`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Quién puede acceder
            </label>
            <Select id={`${formId}-who`} name="who" defaultValue={item?.who ?? ""} disabled={pending} className="mt-1.5"
              options={[{value:"",label:"No especificar"},{value:"Público general",label:"Público general"},...(item?.who && item.who !== "Público general" ? [{value:item.who,label:item.who}] : [])]} />
          </div>
          <input type="hidden" name="how" value={item?.how ?? ""} />
          <div className={formWideFieldClass}>
            <label
              htmlFor={`${formId}-requirements`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Requisitos
            </label>
            <textarea
              id={`${formId}-requirements`}
              name="requirements"
              maxLength={TRAMITE_COPY_MAX}
              defaultValue={item?.requirements ?? ""}
              disabled={pending}
              className={`mt-1.5 ${compactTextareaClass}`}
              placeholder="Uno por línea"
            />
          </div>
          <div className={formWideFieldClass}>
            <label
              htmlFor={`${formId}-notes`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Notas
            </label>
            <textarea
              id={`${formId}-notes`}
              name="notes"
              maxLength={TRAMITE_COPY_MAX}
              defaultValue={item?.notes ?? ""}
              disabled={pending}
              className={`mt-1.5 ${compactTextareaClass}`}
            />
          </div>
          <fieldset disabled={kind === "documentos" || pending} className={kind === "documentos" ? "hidden" : "col-span-full min-w-0"}>
            <label
              htmlFor={`${formId}-notification-email`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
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
              className={`mt-1.5 ${inputClass}`}
            />
            <p id={`${formId}-notification-email-hint`} className="mt-2 text-sm text-[var(--muted)]">
              Privado. Guardá un correo válido para que el área reciba los avisos.
            </p>
          </fieldset>
        </div></div>
        </div>
      </section> : null}

      {kind ? <>
        <ActivitySchedule initial={item?.typeConfig.activitySchedule} pending={pending} />
        <fieldset disabled={pending || kind !== "inscripcion"} className={kind === "inscripcion" ? "min-w-0" : "hidden"}>
          <RegistrationConfig initial={item?.typeConfig.registration} count={item?.registrationCount ?? 0} pending={pending || kind !== "inscripcion"} />
          <div className="mt-8"><TramiteFormBuilder idPrefix="inscripcion-form" name="formFields"
            initialFields={item?.kind === "inscripcion" ? item.formFields : registrationDefaultFields} onFieldCountChange={setRegistrationFieldCount} /></div>
        </fieldset>
        <fieldset disabled={pending || kind !== "form"} className={kind === "form" ? "min-w-0" : "hidden"}>
          <TramiteFormBuilder key={item?.id ?? "new"} name="formFields"
            initialFields={item?.formFields ?? []} onFieldCountChange={setFieldCount} />
        </fieldset>
        {(["turnos", "documentos"] as const).map(configKind => <fieldset key={configKind}
          disabled={pending || kind !== configKind} className={kind === configKind ? "min-w-0" : "hidden"}>
          <TramiteTypeConfig key={`${configKind}-${item?.typeConfig.documents.map(d => d.id ?? d.url).join(",") ?? "new"}`}
            kind={configKind} initial={item?.kind === configKind ? item.typeConfig : undefined}
            counts={item?.bookingCounts} pending={pending || kind !== configKind} />
        </fieldset>)}
      </> : null}

      {state.error ? (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {state.error}
        </p>
      ) : null}
      {publishError ? (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {publishError}
        </p>
      ) : null}
      {state.ok && item ? (
        <p className="text-sm text-[var(--accent)]" role="status">
          Guardado.
        </p>
      ) : null}

      {kind ? <div className="flex flex-wrap justify-end gap-2">
        {item ? (
          <button
            type="button"
            className={btnSecondary}
            disabled={pending || publishPending}
            aria-busy={publishPending}
            onClick={() => {
              setPublishError(null);
              startPublish(async () => {
                const res = await setTramitePublishedAction(
                  item.id,
                  !item.published,
                );
                if (res.error) {
                  setPublishError(res.error);
                  return;
                }
                router.refresh();
              });
            }}
          >
            <PendingLabel pending={publishPending} idle={item.published ? "Despublicar" : "Publicar"} busyLabel={item.published ? "Despublicando…" : "Publicando…"} variant="muted" />
          </button>
        ) : null}
        <button
          id="tramite-save"
          type="submit"
          disabled={pending || publishPending || !canSave}
          title={canSave ? undefined : "Agregá al menos un campo"}
          className={btnPrimary}
        >
          <PendingLabel
            pending={pending}
            idle="Guardar"
            busyLabel="Guardando…"
          />
        </button>
      </div> : null}
    </form></AreaDraftBoundary>
  );
}
