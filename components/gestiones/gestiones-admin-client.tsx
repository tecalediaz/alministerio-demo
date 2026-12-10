"use client";
import {AreaDraftBoundary} from "@/components/areas/area-draft-boundary";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { CardImagePicker } from "@/components/card-image-picker";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
import { createPortal } from "react-dom";
import {
  createGestionAction,
  deleteGestionAction,
  setGestionPublishedAction,
  updateGestionAction,
  type GestionActionState,
  type SiteGestionDTO,
} from "@/app/actions/gestiones";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { PendingLabel } from "@/components/button-spinner";
import { handleFocusTrap } from "@/lib/focus-trap";
import { GestionEditorFields, type GestionDestination } from "./gestion-editor-fields";
import { formRequestError } from "@/lib/form-errors";
import {
  btnPrimary,
  btnSecondary,
  cardClass,
  panelClass,
  sectionTitleClass,
} from "@/lib/ui/styles";
import { ResponsiveActionLabel, ResponsiveActionText } from "@/components/responsive-action-label";
import {responsiveActionGhostClass,responsiveActionSecondaryClass} from "@/lib/ui/styles";
import { AnimatedCollapse } from "@/components/animated-disclosure";
import { SectionHeading } from "@/components/section-heading";

function ComposerChevron({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
      className={`size-4 shrink-0 text-[var(--muted)] transition-transform duration-200 ease-out motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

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

function GestionListItem({
  item,
  featured,
  togglePending,
  onEdit,
  onToggle,
  onDelete,
  destination, busy,
}: {
  item: SiteGestionDTO;
  featured: boolean;
  togglePending: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
  destination:string; busy:boolean;
}) {
  return (
    <li
      className={`${cardClass} @container ${
        featured
          ? "col-span-full grid gap-4 p-3 sm:grid-cols-[minmax(12rem,18rem)_minmax(0,1fr)] sm:items-center sm:p-4"
          : "flex flex-col gap-3 p-3"
      }`}
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-md bg-[var(--muted-bg)]">
        {/* URL remota del proxy público. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate font-semibold text-[var(--foreground)]">
            {item.title}
          </h3>
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
              item.published
                ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                : "bg-[var(--muted-bg)] text-[var(--muted)]"
            }`}
          >
            {item.published ? "Visible" : "Oculta"}
          </span>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">
          {item.summary}
        </p>
        <p className="mt-1.5 text-xs text-[var(--muted)]">{destination}</p>
        <p className="mt-1.5 text-xs text-[var(--muted)]">
          {formatDate(item.publishedAt ?? item.createdAt)}
        </p>
      </div>
      <div className={`mt-auto flex flex-nowrap items-center justify-end gap-1 ${featured ? "sm:col-span-full" : ""}`}>
        <button type="button" onClick={onEdit} disabled={busy} className={responsiveActionSecondaryClass} data-tooltip="Editar" aria-label={`Editar: ${item.title}`}><ResponsiveActionLabel action="edit" text="Editar"/></button>
        <button type="button" onClick={onToggle} disabled={busy} aria-busy={togglePending} data-tooltip={item.published?"Ocultar":"Mostrar"} aria-label={`${item.published?"Ocultar":"Mostrar"}: ${item.title}`} className={responsiveActionGhostClass}>
          <PendingLabel pending={togglePending} idle={<ResponsiveActionLabel action={item.published?"hide":"view"} text={item.published?"Ocultar":"Mostrar"}/>} busyLabel={<ResponsiveActionText>{item.published?"Ocultando…":"Mostrando…"}</ResponsiveActionText>}/>
        </button>
        <button type="button" onClick={onDelete} disabled={busy} className={`${responsiveActionGhostClass} text-[var(--destructive)]`} data-tooltip="Eliminar" aria-label={`Eliminar: ${item.title}`}><ResponsiveActionLabel action="delete" text="Eliminar"/></button>
      </div>
    </li>
  );
}

function EditDialog({
  item,
  open,
  onClose,
  destinations, fixedAreaSlug,
}: {
  item: SiteGestionDTO | null;
  open: boolean;
  onClose: () => void;
  destinations:GestionDestination[]; fixedAreaSlug?:string;
}) {
  const titleId = useId();
  const formId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [state, action, pending] = usePreservedFormAction(
    updateGestionAction,
    {} as GestionActionState,
  );
  const [title, setTitle] = useState(item?.title ?? "");
  const [summary, setSummary] = useState(item?.summary ?? "");
  const [areaSlug,setAreaSlug]=useState(item?.areaSlug??"");


  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      panelRef.current
        ?.querySelector<HTMLInputElement>("input[name='title']")
        ?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [open, item?.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) {
        e.preventDefault();
        onClose();
        return;
      }
      handleFocusTrap(e, panelRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pending, onClose]);

  useEffect(() => {
    if (state.ok) {
      onClose();
      router.refresh();
    }
  }, [state, onClose, router]);

  if (!open || !item) return null;

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--overlay)] p-4"
      onClick={() => {
        if (!pending) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`${cardClass} max-h-[min(90dvh,720px)] w-full max-w-xl overflow-y-auto p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id={titleId}
          className="text-xl font-bold text-[var(--foreground)]"
        >
          Editar publicación
        </h2>
        <AreaDraftBoundary savedVersion={item.id}><form onSubmit={action} className="mt-5 space-y-4">
          <input type="hidden" name="id" value={item.id} />
          <CardImagePicker
            id={`${formId}-image`}
            name="image"
            imageUrl={item.imageUrl}
            disabled={pending}
          />
          <GestionEditorFields id={formId} title={title} setTitle={setTitle} summary={summary} setSummary={setSummary} disabled={pending} areaSlug={areaSlug} setAreaSlug={setAreaSlug} fixedAreaSlug={fixedAreaSlug} destinations={destinations}/>
          {state.error ? (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {state.error}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className={btnSecondary}
            >
              Cancelar
            </button>
            <button type="submit" disabled={pending} className={btnPrimary}>
              <PendingLabel
                pending={pending}
                idle="Guardar"
                busyLabel="Guardando…"
              />
            </button>
          </div>
        </form></AreaDraftBoundary>
      </div>
    </div>,
    document.body,
  );
}

export function GestionesAdminClient({
  items,
  storageReady,
  destinations, fixedAreaSlug,
}: {
  items: SiteGestionDTO[];
  storageReady: boolean;
  destinations:GestionDestination[]; fixedAreaSlug?:string;
}) {
  const router = useRouter();
  const formId = useId();
  const composerId = useId();
  const composerButtonId = `${composerId}-button`;
  const [createState, createAction, createPending] = usePreservedFormAction(
    createGestionAction,
    {} as GestionActionState,
  );
  const [pickerEpoch, setPickerEpoch] = useState(0);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [areaSlug,setAreaSlug]=useState(fixedAreaSlug??"");
  const [listPending,startList]=useTransition();
  const [toggleId,setToggleId]=useState<string|null>(null);
  const [deleteError,setDeleteError]=useState<string|null>(null);
  const [editing, setEditing] = useState<SiteGestionDTO | null>(null);
  const [deleting, setDeleting] = useState<SiteGestionDTO | null>(null);
  const [deletePending, startDelete] = useTransition();
  const [listError, setListError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);


  useEffect(() => {
    if (createState.ok) {
      setTitle("");
      setSummary("");
      setPickerEpoch((n) => n + 1);
      setComposerOpen(false);
      router.refresh();
      return;
    }
    if (createState.error) setComposerOpen(true);
  }, [createState, router]);

  function confirmDelete() {
    if(!deleting)return; const id=deleting.id;setDeleteError(null);
    startDelete(async()=>{try{const result=await deleteGestionAction(id);if(result.error){setDeleteError(result.error);return}setDeleting(null);router.refresh()}catch(error){setDeleteError(formRequestError(error))}});
  }
  function runToggle(item:SiteGestionDTO){
    setToggleId(item.id);setListError(null);
    startList(async()=>{try{const result=await setGestionPublishedAction(item.id,!item.published);if(result.error){setListError(result.error);return}router.refresh()}catch(error){setListError(formRequestError(error))}});
  }
  return (
    <div className="space-y-10">
      {!storageReady ? (
        <p
          className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-[var(--foreground)]"
          role="status"
        >
          Falta configurar R2. Podés armar el texto, pero la imagen no se va a
          guardar hasta que esté el almacenamiento.
        </p>
      ) : null}

      <AreaDraftBoundary savedVersion={pickerEpoch}>
        <section className={`${panelClass} transition-[padding] duration-200 ease-out motion-reduce:transition-none ${composerOpen ? "" : "!py-3"}`}>
          <h2 className={sectionTitleClass}>
            <button
              type="button"
              id={composerButtonId}
              aria-expanded={composerOpen}
              aria-controls={composerId}
              onClick={() => setComposerOpen((open) => !open)}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left outline-none focus-visible:ring-2! focus-visible:ring-[var(--ring)]!"
            >
              Nueva publicación
              <ComposerChevron open={composerOpen} />
            </button>
          </h2>
          <AnimatedCollapse open={composerOpen} id={composerId} labelledBy={composerButtonId}>
            <form
              onSubmit={createAction}
              className="mt-6 space-y-4"
            >
              <div className="grid gap-5 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] lg:items-stretch">
                <CardImagePicker
                  key={pickerEpoch}
                  id={`${formId}-image`}
                  name="image"
                  required
                  disabled={createPending}
                  matchFields
                />
                <GestionEditorFields key={pickerEpoch} id={formId} title={title} setTitle={setTitle} summary={summary} setSummary={setSummary} disabled={createPending} areaSlug={areaSlug} setAreaSlug={setAreaSlug} fixedAreaSlug={fixedAreaSlug} destinations={destinations}/>
              </div>
              {createState.error ? (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                  {createState.error}
                </p>
              ) : null}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={createPending || !storageReady}
                  className={btnPrimary}
                >
                  <PendingLabel
                    pending={createPending}
                    idle="Publicar"
                    busyLabel="Publicando…"
                  />
                </button>
              </div>
            </form>
          </AnimatedCollapse>
        </section>
      </AreaDraftBoundary>

      <section>
        <SectionHeading title="En el sitio" count={items.length} />
        {listError ? (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">
            {listError}
          </p>
        ) : null}
        {items.length === 0 ? (
          <div
            className={`${cardClass} mt-5 px-6 py-14 text-center text-sm text-[var(--muted)]`}
          >
            Todavía no hay publicaciones. Cargá la primera con el formulario de
            arriba.
          </div>
        ) : (
          <ul className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-3">
            {items.map((item, index) => (
              <GestionListItem
                key={item.id}
                item={item}
                featured={index === 0}
                togglePending={listPending&&toggleId===item.id}
                busy={listPending||deletePending}
                destination={destinations.find(option=>option.value===(item.areaSlug??""))?.label??item.areaSlug??"Inicio"}
                onEdit={() => setEditing(item)}
                onToggle={() => runToggle(item)}
                onDelete={() => {setDeleteError(null);setDeleting(item)}}
              />
            ))}
          </ul>
        )}
      </section>

      {editing ? (
        <EditDialog
          key={editing.id}
          item={editing}
          open
          destinations={destinations}
          fixedAreaSlug={fixedAreaSlug}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onClose={() => {
          if (!deletePending) setDeleting(null);
        }}
        onConfirm={confirmDelete}
        title="Eliminar publicación"
        description={
          deleting
            ? `Se saca “${deleting.title}” de la página oficial y se borra la imagen.`
            : undefined
        }
        pending={deletePending}
        error={deleteError}
      />
    </div>
  );
}
