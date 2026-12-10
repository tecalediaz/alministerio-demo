"use client";

import {isTramiteVisible} from "@/lib/tramite-list-filter";
import {ResponsiveActionLabel as ActionLabel} from "@/components/responsive-action-label";
import { PendingLink } from "@/components/pending-link";

import { tramiteKindLabels } from "@/lib/tramite-types";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  changeTramiteHistoryAction,
  setTramitePublishedAction,
  type SiteTramiteListItem,
} from "@/app/actions/tramites";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { useAreaWorkspace } from "@/components/areas/area-workspace-provider";
import { btnGhost, btnPrimary, btnSecondary, cardClass, responsiveActionGhostClass as compactGhost, responsiveActionSecondaryClass as compactSecondary } from "@/lib/ui/styles";
import { PendingLabel } from "@/components/button-spinner";


function formatDate(iso: string): string {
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

export function TramitesAdminList({ items, isAdmin,areaSlug,createHref }: { items: (SiteTramiteListItem & {canEdit?:boolean;historicalOnly?:boolean})[]; isAdmin: boolean;areaSlug?:string;createHref?:string }) {
  const router = useRouter();
  const catalog = useAreaWorkspace()?.areas ?? [];
  const [deleting, setDeleting] = useState<SiteTramiteListItem | null>(null);
  const [historyAction, setHistoryAction] = useState<"delete" | "purge">("delete");
  const [filter, setFilter] = useState("todos");
  const visibleItems = items.filter(item => isTramiteVisible(item,filter));
  const [deletePending, startDelete] = useTransition();
  const [togglePending, startToggle] = useTransition();
  const [togglePendingId, setTogglePendingId] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  function confirmDelete() {
    if (!deleting) return;
    const id = deleting.id;
    startDelete(async () => {
      const res = await changeTramiteHistoryAction(id, historyAction);
      if (res.error) {
        setListError(res.error);
        return;
      }
      setDeleting(null);
      setListError(null);
      router.refresh();
    });
  }

  function togglePublished(item: SiteTramiteListItem) {
    if (togglePending) return;
    setTogglePendingId(item.id);
    setListError(null);
    startToggle(async () => {
      try {
        const res = await setTramitePublishedAction(item.id, !item.published);
        if (res.error) { setListError(res.error); return; }
        router.refresh();
      } catch {
        setListError("No se pudo actualizar la publicación. Intentá nuevamente.");
      }
    });
  }

  return (
    <section>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {createHref ? <PendingLink href={createHref} variant="primary" aria-label="Nuevo trámite" title="Nuevo trámite" busyLabel={<span className="sr-only">Cargando…</span>} className={`${btnPrimary} compact-pending !size-10 shrink-0 !p-0`}><svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg></PendingLink> : null}
        {[["todos", "Todos"], ["publicados", "Publicados"], ["borradores", "Borradores"], ["eliminados", "Eliminados"]].map(([value, label]) => <button key={value} className={filter === value ? btnSecondary : btnGhost} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
      </div>
      {listError ? (
        <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">
          {listError}
        </p>
      ) : null}
      {visibleItems.length === 0 ? (
        <div
          className={`${cardClass} mt-5 px-6 py-14 text-center text-sm text-[var(--muted)]`}
        >
          No hay trámites en este estado.
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 lg:grid-cols-2">
          {visibleItems.map((item) => {
            const area = catalog.find((entry) => entry.slug === item.areaSlug);
            const href=`/tramites/${item.id}${areaSlug?`?area=${encodeURIComponent(areaSlug)}`:""}`;
            const editable=item.canEdit!==false;
            return (
              <li
                key={item.id}
                className={`${cardClass} @container grid min-w-0 grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 p-4`}
              >
                <div className="relative aspect-[3/4] overflow-hidden rounded-md bg-[var(--muted-bg)]">
                  {item.imageUrl ? (
                    // URL remota del proxy público.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="min-w-0 break-words font-semibold text-[var(--foreground)]">
                      {item.title}
                    </h3>
                    {item.kind !== "pagos" && item.kind !== "actividad" ? <span className="text-xs text-[var(--muted)]">{tramiteKindLabels[item.kind]}</span> : null}
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        item.published
                          ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                          : "bg-[var(--muted-bg)] text-[var(--muted)]"
                      }`}
                    >
                      {item.deletedAt ? "Eliminado" : item.published ? "Publicado" : "Borrador"}
                    </span>
                  </div>
                  {item.deletedAt ? <p className="mt-2 text-sm text-[var(--muted)]">Solo lectura. Solo el administrador puede retirarlo definitivamente.</p> : null}
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {area?.name ?? item.areaSlug}
                  </p>
                  <p className="mt-1.5 break-words text-xs text-[var(--muted)]">
                    {item.historicalOnly?"Resultados históricos":`/tramites/${item.slug}`} · {formatDate(item.createdAt)}
                  </p>
                </div>
                <div className="col-span-2 flex flex-nowrap items-center justify-end gap-2">
                  <PendingLink href={href} aria-label={`Ver trámite: ${item.title}`} data-tooltip="Ver trámite" busyLabel={<span className="sr-only @min-[36rem]:not-sr-only">Cargando…</span>} className={compactSecondary}><ActionLabel action="view" text="Ver trámite"/></PendingLink>
                  {item.deletedAt ? <>{isAdmin ? <button aria-label={`Retirar definitivamente: ${item.title}`} data-tooltip="Retirar definitivamente" className={compactGhost} onClick={() => { setHistoryAction("purge"); setDeleting(item); }}><ActionLabel action="delete" text="Retirar definitivamente"/></button> : null}</> : editable ? <>
                    <button type="button" onClick={() => void togglePublished(item)} disabled={togglePending || deletePending} aria-busy={togglePending && togglePendingId === item.id} data-tooltip={item.published ? "Despublicar" : "Publicar"} aria-label={item.published ? "Despublicar" : "Publicar"} className={compactSecondary}><PendingLabel pending={togglePending && togglePendingId === item.id} idle={<ActionLabel action={item.published?"hide":"publish"} text={item.published?"Despublicar":"Publicar"}/>} busyLabel={<span className="sr-only @min-[36rem]:not-sr-only">Actualizando…</span>} variant="muted" /></button>
                    <PendingLink href={`${href}${areaSlug?'&':'?'}editar=1`} aria-label={`Editar: ${item.title}`} data-tooltip="Editar" busyLabel={<span className="sr-only @min-[36rem]:not-sr-only">Cargando…</span>} className={compactGhost}><ActionLabel action="edit" text="Editar"/></PendingLink>
                    <button aria-label={`Eliminar: ${item.title}`} data-tooltip="Eliminar" className={compactGhost} onClick={() => { setHistoryAction("delete"); setDeleting(item); }}><ActionLabel action="delete" text="Eliminar"/></button>
                  </> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onClose={() => {
          if (!deletePending) setDeleting(null);
        }}
        onConfirm={confirmDelete}
        title={historyAction === "delete" ? "Eliminar trámite" : "Retirar definitivamente"}
        description={deleting ? historyAction === "purge" ? `“${deleting.title}” se retirará definitivamente. Esta acción no se puede deshacer. Si tiene solicitudes o reservas, el historial se conserva y el retiro se bloquea.` : `“${deleting.title}” dejará de aparecer en el sitio y quedará disponible solo para lectura.` : undefined}
        error={listError}
        pending={deletePending}
        intent="destructive"
        confirmButtonText={historyAction === "delete" ? "Eliminar" : "Retirar definitivamente"}
        pendingButtonText="Procesando…"
      />
    </section>
  );
}
