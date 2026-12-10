"use client";

import {ResponsiveActionLabel} from "@/components/responsive-action-label";
import {responsiveActionGhostClass,responsiveActionSecondaryClass} from "@/lib/ui/styles";
import { PendingLink } from "@/components/pending-link";

import {
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CardImagePicker } from "@/components/card-image-picker";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
import {
  saveAcreditacionFichaAction,
  savePagoAction,
  setAcreditacionPublishedAction,
  deletePagoAction,
  type AcreditacionActionState,
  type AcreditacionTramiteDTO,
  type SitePagoDTO,
} from "@/app/actions/acreditacion";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { PendingLabel } from "@/components/button-spinner";
import { PageHeader } from "@/components/page-header";
import { PeriodoFields } from "./periodo-fields";
import { SectionHeading } from "@/components/section-heading";
import {
  formatPagoEstado,
} from "@/lib/site-pagos";
import {
  TRAMITE_COPY_MAX,
  TRAMITE_TITLE_MAX,
} from "@/lib/site-tramites";
import {
  btnGhost,
  btnPrimary,
  btnSecondary,
  cardClass,
  inputClass,
  panelClass,
  textareaClass,
} from "@/lib/ui/styles";

function areaQuery(area: string | null) {
  return area ? `?area=${encodeURIComponent(area)}` : "";
}

function FichaForm({
  tramite,
  storageReady,
}: {
  tramite: AcreditacionTramiteDTO | null;
  storageReady: boolean;
}) {
  const router = useRouter();
  const area = useSearchParams().get("area");
  const formId = useId();
  const [state, formAction, pending] = usePreservedFormAction(
    saveAcreditacionFichaAction,
    {} as AcreditacionActionState,
  );
  const [publishPending, startPublish] = useTransition();
  const [publishError, setPublishError] = useState<string | null>(null);

  useEffect(() => {
    if (state.ok && state.programaId) { router.push(`/acreditacion/${state.programaId}${areaQuery(area)}`); router.refresh(); }
  }, [state, router, area]);

  return (
    <form onSubmit={formAction} className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,18rem)] lg:items-start">
      {tramite ? <input type="hidden" name="programaId" value={tramite.id} /> : null}
      <div className="min-w-0 space-y-5">
          <div>
            <label
              htmlFor={`${formId}-title`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Nombre del programa
            </label>
            <input
              id={`${formId}-title`}
              name="title"
              required
              maxLength={TRAMITE_TITLE_MAX}
              defaultValue={tramite?.title ?? ""}
              disabled={pending}
              aria-invalid={Boolean(state.fieldErrors?.title)}
              aria-describedby={state.fieldErrors?.title ? `${formId}-title-error` : undefined}
              className={`mt-1.5 ${inputClass}`}
            />
            {state.fieldErrors?.title ? <p id={`${formId}-title-error`} className="mt-1.5 text-sm text-[var(--destructive)]">{state.fieldErrors.title}</p> : null}
            {tramite ? <p className="mt-1.5 break-all text-xs text-[var(--muted)]">{`/tramites/${tramite.slug}`}</p> : null}
          </div>
          <div>
            <label
              htmlFor={`${formId}-summary`}
              className="text-sm font-medium text-[var(--foreground)]"
            >
              Descripción
            </label>
            <textarea
              id={`${formId}-summary`}
              name="summary"
              maxLength={TRAMITE_COPY_MAX}
              defaultValue={tramite?.summary ?? ""}
              disabled={pending}
              aria-invalid={Boolean(state.fieldErrors?.summary)}
              aria-describedby={state.fieldErrors?.summary ? `${formId}-summary-error` : undefined}
              className={`mt-1.5 min-h-48 ${textareaClass}`}
              placeholder="Descripción del programa."
            />
            {state.fieldErrors?.summary ? <p id={`${formId}-summary-error`} className="mt-1.5 text-sm text-[var(--destructive)]">{state.fieldErrors.summary}</p> : null}
          </div>
      </div>
      <div className="min-w-0 border-t border-[var(--border)] pt-5 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0">
        <p className="text-sm font-medium text-[var(--foreground)]">Foto de la tarjeta</p>
        <div className="mt-1.5 w-full max-w-[12rem] lg:max-w-none">
          <CardImagePicker id={`${formId}-image`} imageUrl={tramite?.imageUrl} disabled={pending || !storageReady} />
        </div>
        {!storageReady ? <p className="mt-2 text-sm text-[var(--muted)]">Falta configurar el almacenamiento para cambiar la imagen.</p> : null}
      </div>

      {state.error ? (
        <p className="text-sm text-red-600 dark:text-red-400 lg:col-span-full" role="alert">
          {state.error}
        </p>
      ) : null}
      {publishError ? (
        <p className="text-sm text-red-600 dark:text-red-400 lg:col-span-full" role="alert">
          {publishError}
        </p>
      ) : null}
      {state.ok ? (
        <p className="text-sm text-[var(--accent)] lg:col-span-full" role="status">
          Guardado.
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2 lg:col-span-full">
        <button type="submit" disabled={pending || publishPending} className={btnPrimary}>
          <PendingLabel
            pending={pending}
            idle={tramite ? "Guardar programa" : "Publicar"}
            busyLabel={tramite ? "Guardando…" : "Creando…"}
          />
        </button>
        {tramite ? (
          <button
            type="button"
            className={btnSecondary}
            disabled={pending || publishPending}
            aria-busy={publishPending}
            onClick={() => {
              setPublishError(null);
              startPublish(async () => {
                const res = await setAcreditacionPublishedAction(
                  tramite.id, !tramite.published,
                );
                if (res.error) {
                  setPublishError(res.error);
                  return;
                }
                router.refresh();
              });
            }}
          >
            <PendingLabel pending={publishPending} idle={tramite.published ? "Despublicar" : "Publicar"} busyLabel={tramite.published ? "Despublicando…" : "Publicando…"} variant="muted" />
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function AcreditacionAdmin({ tramite, pagos, storageReady }: {
  tramite: AcreditacionTramiteDTO | null; pagos: SitePagoDTO[]; storageReady: boolean;
}) {
  const router = useRouter();
  const area = useSearchParams().get("area");
  const [editing, setEditing] = useState<SitePagoDTO | null>(null);
  const [showFicha, setShowFicha] = useState(!tramite);
  const [visible, setVisible] = useState(10);
  const [state, action, pending] = usePreservedFormAction(savePagoAction, {} as AcreditacionActionState);
  const [nonce, setNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SitePagoDTO | null>(null);
  const [deleting, startDelete] = useTransition();
  useEffect(() => {
    if (state.ok) { setEditing(null); setNonce(n => n + 1); router.refresh(); }
  }, [state, router]);
  return <div className="space-y-8">
    <PageHeader className="max-sm:flex-wrap max-sm:[&_.header-controls]:w-full" title={tramite?.title ?? "Crear programa"} actions={<>{tramite ? <button className={`${btnGhost} border-0 bg-transparent hover:bg-transparent`} onClick={() => setShowFicha(v => !v)}>{showFicha ? "Cerrar edición" : "Editar programa"}</button> : null}<PendingLink href={`/pagina/programas${areaQuery(area)}`} className={btnSecondary}>Volver</PendingLink></>} />
    <section hidden={!showFicha} className={showFicha ? panelClass : "hidden"}><FichaForm tramite={tramite} storageReady={storageReady} /></section>
    {tramite ? <>
      <section className={panelClass}>
        <SectionHeading title={editing ? "Editar acreditación" : "Agregar acreditación"} />
        <form key={`${editing?.id ?? "new"}-${nonce}`} onSubmit={action} className="@container mt-6 space-y-5">
          <input type="hidden" name="programaId" value={tramite.id} />
          {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
          <div className="grid min-w-0 grid-cols-1 gap-4 @min-[18rem]:grid-cols-2 @min-[52rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1.15fr)_minmax(0,.6fr)_auto] @min-[52rem]:items-end">
            <PeriodoFields key={`${editing?.id ?? "new"}-${nonce}`} editing={editing} disabled={pending} />
            <div className="col-span-full flex flex-wrap justify-end gap-2 @min-[52rem]:col-span-1">{editing ? <button type="button" className={btnSecondary} disabled={pending} onClick={() => setEditing(null)}>Cancelar</button> : null}<button className={btnPrimary} disabled={pending}><PendingLabel pending={pending} idle={editing ? "Guardar cambios" : "Agregar acreditación"} busyLabel="Guardando…" /></button></div>
          </div>
          <p className="text-sm text-[var(--muted)]">Se publica al guardar. Si la fecha es futura, pasa automáticamente a acreditado cuando llega la hora.</p>
          {state.error ? <p role="alert">{state.error}</p> : null}
        </form>
      </section>
      <section className={panelClass}><SectionHeading title="Historial de acreditaciones" count={pagos.length} />
        {error ? <p role="alert">{error}</p> : null}
        {pagos.length === 0 ? <p className="mt-6 text-[var(--muted)]">Todavía no hay acreditaciones.</p> : <ul className="mt-6 space-y-3">{pagos.slice(0, visible).map(item => <li key={item.id} className={`${cardClass} @container flex flex-wrap items-center justify-between gap-3 p-4`}><div><p className="font-semibold">{item.periodo}</p><p className="text-sm text-[var(--muted)]">{formatPagoEstado(new Date(item.scheduledAt), item.paidAt ? new Date(item.paidAt) : null).label}</p>{!item.published ? <p className="text-sm text-[var(--muted)]">No publicado</p> : null}</div><div className="flex gap-2"><button className={responsiveActionSecondaryClass} data-tooltip="Editar acreditación" aria-label={`Editar acreditación ${item.periodo}`} disabled={pending} onClick={() => setEditing(item)}><ResponsiveActionLabel action="edit" text="Editar"/></button><button className={responsiveActionGhostClass} data-tooltip="Eliminar acreditación" aria-label={`Eliminar acreditación ${item.periodo}`} disabled={deleting} onClick={() => setDeleteTarget(item)}><ResponsiveActionLabel action="delete" text="Eliminar"/></button></div></li>)}</ul>}
        {visible < pagos.length ? <div className="mt-6 flex justify-center"><button className={btnSecondary} onClick={() => setVisible(v => v + 10)}>Mostrar más</button></div> : null}
      </section>
    </> : null}
    <ConfirmDeleteDialog open={Boolean(deleteTarget)} onClose={() => { if (!deleting) setDeleteTarget(null); }} title="Eliminar acreditación" description={deleteTarget ? `Se eliminará la acreditación de ${deleteTarget.periodo}.` : undefined} pending={deleting} error={error} onConfirm={() => { if (!deleteTarget) return; const id = deleteTarget.id; setError(null); startDelete(async () => { const result = await deletePagoAction(id); if (result.error) setError(result.error); else { setDeleteTarget(null); if (editing?.id === id) setEditing(null); router.refresh(); } }); }} />
  </div>;
}
