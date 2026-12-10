"use client";

import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import {
  createGestionAction,
  deleteGestionAction,
  setGestionPublishedAction,
  updateGestionAction,
  type GestionActionState,
  type SiteGestionDTO,
} from "@/app/actions/gestiones";
import { AreaDraftBoundary } from "@/components/areas/area-draft-boundary";
import { useFormDirty } from "@/components/areas/use-form-dirty";
import { PendingLabel } from "@/components/button-spinner";
import { CardImagePicker } from "@/components/card-image-picker";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { EmptyState } from "@/components/empty-state";
import { Dialog } from "@/components/ui/dialog";
import { IconAlert, IconEye, IconEyeOff, IconPlus, IconTrash } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";
import { MoreMenu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
import { useUnsavedGuard } from "@/components/use-unsaved-guard";
import { formRequestError } from "@/lib/form-errors";
import { GestionEditorFields, type GestionDestination } from "./gestion-editor-fields";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("es-AR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function StatusBadge({ published, pending, className = "" }: { published: boolean; pending: boolean; className?: string }) {
  return (
    <span className={`badge shrink-0 ${published && !pending ? "badge-success" : ""} ${className}`}>
      {pending ? (published ? "Ocultando…" : "Mostrando…") : published ? "Visible" : "Oculta"}
    </span>
  );
}

function GestionRow({
  item,
  destination,
  togglePending,
  busy,
  onEdit,
  onToggle,
  onDelete,
}: {
  item: SiteGestionDTO;
  destination: string;
  togglePending: boolean;
  busy: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const date = formatDate(item.publishedAt ?? item.createdAt);
  return (
    <li className="row flex-wrap gap-x-3 gap-y-1.5 sm:flex-nowrap" aria-busy={togglePending || undefined}>
      {/* URL remota del proxy público. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.imageUrl}
        alt=""
        loading="lazy"
        className="h-10 w-14 shrink-0 rounded-md bg-[var(--muted-bg)] object-cover sm:h-12 sm:w-[4.5rem]"
      />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-sm font-medium text-[var(--foreground)]">{item.title}</h3>
          <StatusBadge published={item.published} pending={togglePending} className="sm:hidden" />
        </div>
        <p className="truncate text-[13px] text-[var(--muted)]">{item.summary}</p>
      </div>
      <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:shrink-0 sm:gap-3">
        <p className="min-w-0 flex-1 truncate text-xs text-[var(--muted)] sm:w-40 sm:flex-none sm:text-[13px]">
          <span className="sm:block sm:truncate sm:text-[var(--foreground)]">{destination}</span>
          {date ? (
            <>
              <span className="sm:hidden"> · </span>
              <span className="sm:block sm:text-xs">{date}</span>
            </>
          ) : null}
        </p>
        <span className="hidden w-20 sm:block">
          <StatusBadge published={item.published} pending={togglePending} />
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onEdit}
            disabled={busy}
            aria-label={`Editar: ${item.title}`}
            className="btn btn-secondary btn-sm"
          >
            Editar
          </button>
          <MoreMenu
            ariaLabel={`Más acciones: ${item.title}`}
            className="btn btn-ghost btn-icon btn-sm"
            actions={[
              {
                label: item.published ? "Ocultar" : "Mostrar",
                icon: item.published ? <IconEyeOff /> : <IconEye />,
                onSelect: onToggle,
                disabled: busy,
              },
              { label: "Eliminar", icon: <IconTrash />, onSelect: onDelete, danger: true, disabled: busy },
            ]}
          />
        </div>
      </div>
    </li>
  );
}

/** Alta y edición comparten el panel: sin `item` publica uno nuevo. */
function GestionPanel({
  item,
  destinations,
  fixedAreaSlug,
  storageReady,
  onClose,
  onSaved,
}: {
  item: SiteGestionDTO | null;
  destinations: GestionDestination[];
  fixedAreaSlug?: string;
  storageReady: boolean;
  onClose: () => void;
  onSaved: (created: boolean, published: boolean) => void;
}) {
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const publishedRef = useRef<HTMLInputElement>(null);
  const creating = item === null;
  const [state, submit, pending] = usePreservedFormAction(
    creating ? createGestionAction : updateGestionAction,
    {} as GestionActionState,
  );
  const [title, setTitle] = useState(item?.title ?? "");
  const [summary, setSummary] = useState(item?.summary ?? "");
  const [areaSlug, setAreaSlug] = useState(item?.areaSlug ?? fixedAreaSlug ?? "");
  const [asDraft, setAsDraft] = useState(false);
  const dirty = useFormDirty(formRef, item?.id ?? "nuevo");
  const { guard, dialog } = useUnsavedGuard(dirty && !state.ok);
  const close = () => guard(onClose);

  useEffect(() => {
    if (state.ok) onSaved(creating, publishedRef.current?.value !== "0");
  }, [state, creating, onSaved]);

  /** El botón elegido define si se publica o queda como borrador (solo al crear). */
  function choose(draft: boolean) {
    if (publishedRef.current) publishedRef.current.value = draft ? "0" : "1";
    setAsDraft(draft);
  }

  return (
    <Dialog
      open
      variant="panel"
      onClose={close}
      busy={pending}
      title={creating ? "Nuevo destacado" : "Editar destacado"}
      description={creating ? "Publicalo ahora o guardalo como borrador para revisarlo después." : undefined}
      initialFocus="input[name='title']"
      footer={
        <>
          <button type="button" onClick={close} disabled={pending} className="btn btn-ghost">
            Cancelar
          </button>
          {creating ? (
            <button type="submit" form={formId} disabled={pending} onClick={() => choose(true)} className="btn btn-secondary">
              <PendingLabel
                pending={pending && asDraft}
                idle={<ShortLabel long="Guardar como borrador" short="Borrador" />}
                busyLabel="Guardando…"
                variant="muted"
              />
            </button>
          ) : null}
          <button type="submit" form={formId} disabled={pending} onClick={() => choose(false)} className="btn btn-primary">
            <PendingLabel
              pending={pending && !asDraft}
              idle={creating ? "Publicar" : "Guardar cambios"}
              busyLabel={creating ? "Publicando…" : "Guardando…"}
            />
          </button>
        </>
      }
    >
      <AreaDraftBoundary savedVersion={item?.id ?? "nuevo"}>
        <form ref={formRef} id={formId} onSubmit={submit} className="grid min-w-0 gap-3">
          {item ? <input type="hidden" name="id" value={item.id} /> : null}
          {creating ? <input ref={publishedRef} type="hidden" name="published" defaultValue="1" /> : null}
          {state.error ? (
            <p role="alert" className="banner banner-danger">
              <IconAlert className="mt-0.5 shrink-0" />
              <span className="min-w-0">{state.error}</span>
            </p>
          ) : null}
          <div className="min-w-0">
            <p className="field-label">Imagen</p>
            <div className="flex min-w-0 items-start gap-3">
              <div className="w-32 shrink-0 sm:w-40">
                <CardImagePicker
                  id={`${formId}-image`}
                  name="image"
                  imageUrl={item?.imageUrl}
                  required={creating}
                  disabled={pending}
                />
              </div>
              <p className="min-w-0 pt-1 text-xs text-[var(--muted)]">
                {creating
                  ? "Obligatoria. JPG, PNG o WebP de hasta 20 MB."
                  : storageReady
                    ? "Elegí otra solo si querés reemplazar la actual."
                    : "No se puede cambiar hasta que esté configurado el almacenamiento."}
              </p>
            </div>
          </div>
          <GestionEditorFields
            id={formId}
            title={title}
            setTitle={setTitle}
            summary={summary}
            setSummary={setSummary}
            disabled={pending}
            areaSlug={areaSlug}
            setAreaSlug={setAreaSlug}
            fixedAreaSlug={fixedAreaSlug}
            destinations={destinations}
          />
        </form>
      </AreaDraftBoundary>
      {dialog}
    </Dialog>
  );
}

export function GestionesAdminClient({
  items,
  storageReady,
  destinations,
  fixedAreaSlug,
}: {
  items: SiteGestionDTO[];
  storageReady: boolean;
  destinations: GestionDestination[];
  fixedAreaSlug?: string;
}) {
  const toast = useToast();
  const [panel, setPanel] = useState<{ item: SiteGestionDTO | null } | null>(null);
  const [deleting, setDeleting] = useState<SiteGestionDTO | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();
  const [togglePending, startToggle] = useTransition();
  const [toggleId, setToggleId] = useState<string | null>(null);
  const busy = togglePending || deletePending;

  const closePanel = useCallback(() => setPanel(null), []);
  // Las acciones revalidan la sección: la lista se actualiza sola, sin `router.refresh()`.
  const handleSaved = useCallback(
    (created: boolean, published: boolean) => {
      setPanel(null);
      toast.success(created ? (published ? "Destacado publicado" : "Borrador guardado. No se muestra en el sitio.") : "Cambios guardados");
    },
    [toast],
  );

  function confirmDelete() {
    if (!deleting) return;
    const id = deleting.id;
    setDeleteError(null);
    startDelete(async () => {
      try {
        const result = await deleteGestionAction(id);
        if (result.error) {
          setDeleteError(result.error);
          return;
        }
        setDeleting(null);
        toast.success("Destacado eliminado");
      } catch (error) {
        setDeleteError(formRequestError(error));
      }
    });
  }

  function runToggle(item: SiteGestionDTO) {
    setToggleId(item.id);
    startToggle(async () => {
      try {
        const result = await setGestionPublishedAction(item.id, !item.published);
        if (result.error) {
          toast.error(result.error);
          return;
        }
        toast.success(item.published ? "Destacado oculto" : "Destacado visible en el sitio");
      } catch (error) {
        toast.error(formRequestError(error));
      }
    });
  }

  const newButton = (
    <button
      type="button"
      onClick={() => setPanel({ item: null })}
      disabled={!storageReady}
      aria-describedby={storageReady ? undefined : "destacados-sin-almacenamiento"}
      className="btn btn-primary shrink-0"
    >
      <IconPlus />
      <ShortLabel long="Nuevo destacado" short="Nuevo" />
    </button>
  );

  return (
    <div className="space-y-3">
      {!storageReady ? (
        <p id="destacados-sin-almacenamiento" role="status" className="banner banner-warning">
          <IconAlert className="mt-0.5 shrink-0 text-[var(--warning)]" />
          <span className="min-w-0">
            Falta configurar el almacenamiento de imágenes (R2). Hasta que esté listo no se pueden publicar
            destacados nuevos ni cambiar la imagen de los que ya están.
          </span>
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="card">
          <EmptyState
            title="Todavía no hay destacados"
            description="Son publicaciones con imagen que se muestran en el inicio del sitio o en la página de un área."
            action={
              <button
                type="button"
                onClick={() => setPanel({ item: null })}
                disabled={!storageReady}
                aria-describedby={storageReady ? undefined : "destacados-sin-almacenamiento"}
                className="btn btn-primary"
              >
                <IconPlus />
                Nuevo destacado
              </button>
            }
          />
        </div>
      ) : (
        <section aria-labelledby="destacados-en-el-sitio" className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <h2 id="destacados-en-el-sitio" className="section-title">
                En el sitio
              </h2>
              <p className="text-[13px] text-[var(--muted)]">
                {items.length} {items.length === 1 ? "publicación" : "publicaciones"}
              </p>
            </div>
            {newButton}
          </div>
          <ul className="card row-list">
            {items.map((item) => (
              <GestionRow
                key={item.id}
                item={item}
                destination={
                  destinations.find((option) => option.value === (item.areaSlug ?? ""))?.label ??
                  item.areaSlug ??
                  "Inicio"
                }
                togglePending={togglePending && toggleId === item.id}
                busy={busy}
                onEdit={() => setPanel({ item })}
                onToggle={() => runToggle(item)}
                onDelete={() => {
                  setDeleteError(null);
                  setDeleting(item);
                }}
              />
            ))}
          </ul>
        </section>
      )}

      {panel ? (
        <GestionPanel
          key={panel.item?.id ?? "nuevo"}
          item={panel.item}
          destinations={destinations}
          fixedAreaSlug={fixedAreaSlug}
          storageReady={storageReady}
          onClose={closePanel}
          onSaved={handleSaved}
        />
      ) : null}
      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onClose={() => {
          if (!deletePending) setDeleting(null);
        }}
        onConfirm={confirmDelete}
        title="Eliminar destacado"
        description={
          deleting ? `Se saca “${deleting.title}” del sitio y se borra la imagen. No se puede deshacer.` : undefined
        }
        pending={deletePending}
        error={deleteError}
      />
    </div>
  );
}
