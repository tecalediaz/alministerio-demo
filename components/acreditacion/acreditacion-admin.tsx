"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  deletePagoAction,
  saveAcreditacionFichaAction,
  savePagoAction,
  setAcreditacionPublishedAction,
  type AcreditacionActionState,
  type AcreditacionTramiteDTO,
  type SitePagoDTO,
} from "@/app/actions/acreditacion";
import { PendingLabel } from "@/components/button-spinner";
import { CardImagePicker } from "@/components/card-image-picker";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PendingLink } from "@/components/pending-link";
import { Dialog } from "@/components/ui/dialog";
import { IconPlus, IconTrash } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";
import { MoreMenu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { useFormDirty } from "@/components/areas/use-form-dirty";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
import { useUnsavedGuard } from "@/components/use-unsaved-guard";
import { formatPagoEstado, instantToDatetimeLocal } from "@/lib/site-pagos";
import { TRAMITE_COPY_MAX, TRAMITE_TITLE_MAX } from "@/lib/site-tramites";
import { PeriodoFields } from "./periodo-fields";

const PAGE_SIZE = 10;

/** "2026-05-04T10:30" (hora de Argentina) → "04/05/2026 · 10:30". */
function formatFechaHora(iso: string) {
  const local = instantToDatetimeLocal(iso);
  const [y, m, d] = local.slice(0, 10).split("-");
  return `${d}/${m}/${y} · ${local.slice(11, 16)}`;
}

function areaQuery(area: string | null) {
  return area ? `?area=${encodeURIComponent(area)}` : "";
}

/** Campos de la ficha: nombre, descripción y foto. Los usan el alta (en la página) y la edición (en el panel). */
function FichaFields({
  formId,
  tramite,
  state,
  pending,
  storageReady,
}: {
  formId: string;
  tramite: AcreditacionTramiteDTO | null;
  state: AcreditacionActionState;
  pending: boolean;
  storageReady: boolean;
}) {
  const titleError = state.fieldErrors?.title;
  const summaryError = state.fieldErrors?.summary;
  return (
    <div className="grid min-w-0 gap-3">
      {state.error ? (
        <p role="alert" className="banner banner-danger">{state.error}</p>
      ) : null}
      <div className="min-w-0">
        <label htmlFor={`${formId}-title`} className="field-label">Nombre del programa</label>
        <input
          id={`${formId}-title`}
          name="title"
          required
          maxLength={TRAMITE_TITLE_MAX}
          defaultValue={tramite?.title ?? ""}
          disabled={pending}
          aria-invalid={Boolean(titleError)}
          aria-describedby={titleError ? `${formId}-title-error` : undefined}
          className="input"
        />
        {titleError ? <p id={`${formId}-title-error`} role="alert" className="field-error">{titleError}</p> : null}
      </div>
      <div className="min-w-0">
        <label htmlFor={`${formId}-summary`} className="field-label">Descripción</label>
        <textarea
          id={`${formId}-summary`}
          name="summary"
          maxLength={TRAMITE_COPY_MAX}
          defaultValue={tramite?.summary ?? ""}
          disabled={pending}
          aria-invalid={Boolean(summaryError)}
          aria-describedby={summaryError ? `${formId}-summary-error` : undefined}
          className="textarea min-h-40"
          placeholder="Descripción del programa."
        />
        {summaryError ? <p id={`${formId}-summary-error`} role="alert" className="field-error">{summaryError}</p> : null}
      </div>
      <div className="min-w-0">
        <p className="field-label">Foto de la tarjeta</p>
        <div className="w-full max-w-[11rem]">
          <CardImagePicker id={`${formId}-image`} imageUrl={tramite?.imageUrl} disabled={pending || !storageReady} />
        </div>
        {!storageReady ? (
          <p className="field-help">Falta configurar el almacenamiento para cambiar la imagen.</p>
        ) : null}
      </div>
    </div>
  );
}

/** Alta: la ficha va en la página y al guardar se abre el detalle del programa. */
function NewProgramaForm({ storageReady, backHref }: { storageReady: boolean; backHref: string }) {
  const router = useRouter();
  const toast = useToast();
  const area = useSearchParams().get("area");
  const formId = useId();
  const [state, onSubmit, pending] = usePreservedFormAction(saveAcreditacionFichaAction, {} as AcreditacionActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const dirty = useFormDirty(formRef);
  const { guard, dialog } = useUnsavedGuard(dirty && !state.ok);

  useEffect(() => {
    if (!state.ok || !state.programaId) return;
    toast.success("Programa guardado");
    router.push(`/acreditacion/${state.programaId}${areaQuery(area)}`);
  }, [state, router, area, toast]);

  return (
    <form ref={formRef} onSubmit={onSubmit} className="max-w-3xl space-y-3">
      <section className="card">
        <div className="card-head">
          <h2 className="section-title">Datos del programa</h2>
        </div>
        <div className="card-body">
          <FichaFields formId={formId} tramite={null} state={state} pending={pending} storageReady={storageReady} />
        </div>
      </section>
      <p className="text-[13px] text-[var(--muted)]">
        Se publica en la página al crearlo. Después vas a poder cargar sus acreditaciones o despublicarlo.
      </p>
      <div className="flex flex-wrap justify-end gap-2 max-sm:[&>*]:flex-1">
        <PendingLink
          href={backHref}
          className="btn btn-ghost"
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dirty) return;
            event.preventDefault();
            guard(() => router.push(backHref));
          }}
        >
          Cancelar
        </PendingLink>
        <button type="submit" disabled={pending} className="btn btn-primary">
          <PendingLabel pending={pending} idle="Publicar programa" busyLabel="Publicando…" />
        </button>
      </div>
      {dialog}
    </form>
  );
}

/** Edición de la ficha en un panel lateral. Se monta al abrir, así cada apertura arranca limpia. */
function FichaDialog({
  tramite,
  storageReady,
  onClose,
}: {
  tramite: AcreditacionTramiteDTO;
  storageReady: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const formId = useId();
  const [state, onSubmit, pending] = usePreservedFormAction(saveAcreditacionFichaAction, {} as AcreditacionActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const dirty = useFormDirty(formRef);
  const { guard, dialog } = useUnsavedGuard(dirty && !state.ok);
  const close = () => guard(onClose);

  // La acción revalida la página: los datos nuevos llegan solos, sin `router.refresh()`.
  useEffect(() => {
    if (!state.ok) return;
    toast.success("Programa guardado");
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar el resultado del guardado
  }, [state]);

  return (
    <Dialog
      open
      onClose={close}
      variant="panel"
      title="Editar datos del programa"
      busy={pending}
      footer={
        <>
          <button type="button" className="btn btn-ghost" disabled={pending} onClick={close}>Cancelar</button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={pending}>
            <PendingLabel pending={pending} idle="Guardar cambios" busyLabel="Guardando…" />
          </button>
        </>
      }
    >
      <form ref={formRef} id={formId} onSubmit={onSubmit}>
        <input type="hidden" name="programaId" value={tramite.id} />
        <FichaFields formId={formId} tramite={tramite} state={state} pending={pending} storageReady={storageReady} />
      </form>
      {dialog}
    </Dialog>
  );
}

/** Alta y edición de una acreditación en el mismo panel lateral. */
function PagoDialog({
  programaId,
  editing,
  onClose,
}: {
  programaId: string;
  editing: SitePagoDTO | null;
  onClose: () => void;
}) {
  const toast = useToast();
  const formId = useId();
  const [state, onSubmit, pending] = usePreservedFormAction(savePagoAction, {} as AcreditacionActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const dirty = useFormDirty(formRef);
  const { guard, dialog } = useUnsavedGuard(dirty && !state.ok);
  const close = () => guard(onClose);

  useEffect(() => {
    if (!state.ok) return;
    toast.success(editing ? "Acreditación guardada" : "Acreditación agregada");
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar el resultado del guardado
  }, [state]);

  return (
    <Dialog
      open
      onClose={close}
      variant="panel"
      title={editing ? "Editar acreditación" : "Agregar acreditación"}
      description={editing ? editing.periodo : undefined}
      busy={pending}
      footer={
        <>
          <button type="button" className="btn btn-ghost" disabled={pending} onClick={close}>Cancelar</button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={pending}>
            <PendingLabel pending={pending} idle={editing ? "Guardar cambios" : "Agregar acreditación"} busyLabel="Guardando…" />
          </button>
        </>
      }
    >
      <form ref={formRef} id={formId} onSubmit={onSubmit} className="grid gap-3">
        <input type="hidden" name="programaId" value={programaId} />
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
        {state.error ? <p role="alert" className="banner banner-danger">{state.error}</p> : null}
        <PeriodoFields editing={editing} disabled={pending} />
        <p className="text-[13px] text-[var(--muted)]">
          Se publica al guardar. Si la fecha es futura, pasa automáticamente a acreditado cuando llega la hora.
        </p>
      </form>
      {dialog}
    </Dialog>
  );
}

function ProgramaDatos({ tramite }: { tramite: AcreditacionTramiteDTO }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="section-title">Datos del programa</h2>
      </div>
      <div className="card-body flex min-w-0 gap-3 max-sm:flex-col sm:gap-4">
        <div className="w-24 shrink-0 sm:w-28">
          {tramite.imageUrl ? (
            // La foto llega por el proxy propio; no pasa por el optimizador de imágenes.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tramite.imageUrl}
              alt={`Foto de la tarjeta de ${tramite.title}`}
              className="aspect-[3/4] w-full rounded-md border border-[var(--border)] object-cover"
            />
          ) : (
            <div className="flex aspect-[3/4] w-full items-center justify-center rounded-md border border-dashed border-[var(--border)] p-2 text-center text-xs text-[var(--muted)]">
              Sin foto
            </div>
          )}
        </div>
        <dl className="grid min-w-0 flex-1 content-start gap-3">
          <div className="min-w-0">
            <dt className="text-xs text-[var(--muted)]">Nombre</dt>
            <dd className="break-words">{tramite.title}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-[var(--muted)]">Dirección en la página</dt>
            <dd className="break-all text-[13px]">{`/tramites/${tramite.slug}`}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-[var(--muted)]">Descripción</dt>
            <dd className={`break-words whitespace-pre-line ${tramite.summary.trim() ? "" : "text-[var(--muted)]"}`}>
              {tramite.summary.trim() ? tramite.summary : "Sin descripción."}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

export function AcreditacionAdmin({ tramite, pagos, storageReady }: {
  tramite: AcreditacionTramiteDTO | null; pagos: SitePagoDTO[]; storageReady: boolean;
}) {
  const toast = useToast();
  const area = useSearchParams().get("area");
  const backHref = `/pagina/programas${areaQuery(area)}`;

  const [fichaOpen, setFichaOpen] = useState(false);
  /** `"new"` abre el panel vacío; un pago lo abre para editar. */
  const [pagoPanel, setPagoPanel] = useState<SitePagoDTO | "new" | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [deleteTarget, setDeleteTarget] = useState<SitePagoDTO | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const [publishPending, startPublish] = useTransition();
  const [publishError, setPublishError] = useState<string | null>(null);

  if (!tramite) {
    return (
      <div className="space-y-4 pb-12">
        <PageHeader title="Crear programa" backHref={backHref} />
        <NewProgramaForm storageReady={storageReady} backHref={backHref} />
      </div>
    );
  }

  const programaId = tramite.id;
  const published = tramite.published;

  function togglePublished() {
    setPublishError(null);
    startPublish(async () => {
      const res = await setAcreditacionPublishedAction(programaId, !published);
      if (res.error) {
        setPublishError(res.error);
        return;
      }
      toast.success(published ? "Programa despublicado" : "Programa publicado");
    });
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteError(null);
    startDelete(async () => {
      const result = await deletePagoAction(id);
      if (result.error) {
        setDeleteError(result.error);
        return;
      }
      setDeleteTarget(null);
      toast.success("Acreditación eliminada");
    });
  }

  const addButton = (
    <button type="button" className="btn btn-primary" onClick={() => setPagoPanel("new")}>
      <IconPlus />
      <ShortLabel long="Agregar acreditación" short="Agregar" />
    </button>
  );

  return (
    <div className="space-y-4 pb-12">
      <PageHeader
        title={tramite.title}
        backHref={backHref}
        description={
          <span className={`badge ${published ? "badge-success" : ""}`}>
            {published ? "Publicado" : "Sin publicar"}
          </span>
        }
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={publishPending}
              aria-busy={publishPending}
              onClick={togglePublished}
            >
              <PendingLabel
                pending={publishPending}
                idle={published ? "Despublicar" : "Publicar"}
                busyLabel={published ? "Despublicando…" : "Publicando…"}
                variant="muted"
              />
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setFichaOpen(true)}>
              Editar datos
            </button>
          </>
        }
      />

      {publishError ? <p role="alert" className="banner banner-danger">{publishError}</p> : null}

      <ProgramaDatos tramite={tramite} />

      <section className="card overflow-hidden">
        <div className="card-head">
          <h2 className="section-title flex items-center gap-2">
            Acreditaciones
            {pagos.length > 0 ? <span className="count">{pagos.length}</span> : null}
          </h2>
          {pagos.length > 0 ? addButton : null}
        </div>
        {pagos.length === 0 ? (
          <EmptyState
            title="Todavía no hay acreditaciones"
            description="Cargá el período, la fecha y la hora de cada pago. Se muestran en la página del programa."
            action={addButton}
          />
        ) : (
          <>
            <div className="table-wrap rounded-none border-0">
              <table className="data-table stack-sm">
                <thead>
                  <tr>
                    <th scope="col">Período</th>
                    <th scope="col">Fecha y hora</th>
                    <th scope="col">Estado</th>
                    <th scope="col"><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pagos.slice(0, visible).map((item) => {
                    const estado = formatPagoEstado(new Date(item.scheduledAt), item.paidAt ? new Date(item.paidAt) : null);
                    return (
                      <tr key={item.id}>
                        <td className="font-medium">{item.periodo}</td>
                        <td data-label="Fecha y hora" className="tabular-nums" title={estado.label}>
                          {formatFechaHora(item.scheduledAt)}
                        </td>
                        <td data-label="Estado">
                          <span className="inline-flex flex-wrap items-center gap-1 align-middle">
                            <span className={`badge ${estado.status === "paid" ? "badge-success" : "badge-accent"}`}>
                              {estado.status === "paid" ? "Acreditado" : "Programado"}
                            </span>
                            {!item.published ? <span className="badge">No publicado</span> : null}
                          </span>
                        </td>
                        <td className="cell-actions sm:w-px">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              aria-label={`Editar acreditación ${item.periodo}`}
                              onClick={() => setPagoPanel(item)}
                            >
                              Editar
                            </button>
                            <MoreMenu
                              ariaLabel={`Más acciones de la acreditación ${item.periodo}`}
                              className="btn btn-ghost btn-icon btn-sm"
                              actions={[
                                {
                                  label: "Eliminar",
                                  icon: <IconTrash />,
                                  danger: true,
                                  disabled: deleting,
                                  onSelect: () => {
                                    setDeleteError(null);
                                    setDeleteTarget(item);
                                  },
                                },
                              ]}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {visible < pagos.length ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] px-3 py-2">
                <p className="text-xs text-[var(--muted)]">
                  Mostrando {Math.min(visible, pagos.length)} de {pagos.length}
                </p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                  Mostrar más
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {fichaOpen ? (
        <FichaDialog tramite={tramite} storageReady={storageReady} onClose={() => setFichaOpen(false)} />
      ) : null}
      {pagoPanel ? (
        <PagoDialog
          key={pagoPanel === "new" ? "new" : pagoPanel.id}
          programaId={programaId}
          editing={pagoPanel === "new" ? null : pagoPanel}
          onClose={() => setPagoPanel(null)}
        />
      ) : null}
      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Eliminar acreditación"
        description={deleteTarget ? `Se eliminará la acreditación de ${deleteTarget.periodo}.` : undefined}
        pending={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
