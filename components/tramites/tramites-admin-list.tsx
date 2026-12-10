"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  changeTramiteHistoryAction,
  setTramitePublishedAction,
  type SiteTramiteListItem,
} from "@/app/actions/tramites";
import { useAreaWorkspace } from "@/components/areas/area-workspace-provider";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { EmptyState } from "@/components/empty-state";
import { PendingLink } from "@/components/pending-link";
import { IconEdit, IconEye, IconEyeOff, IconPlus, IconTrash } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";
import { MoreMenu } from "@/components/ui/menu";
import { SearchInput } from "@/components/ui/search-input";
import { useToast } from "@/components/ui/toast";
import { isTramiteVisible } from "@/lib/tramite-list-filter";
import { tramiteKindLabel } from "./tramite-labels";

type ListItem = SiteTramiteListItem & {
  canEdit?: boolean;
  historicalOnly?: boolean;
  /** Solicitudes recibidas en total y en los últimos 7 días. */
  submissionCount?: number;
  recentSubmissionCount?: number;
};

const FILTERS = [
  { value: "todos", label: "Todos", empty: "No hay trámites para mostrar." },
  { value: "publicados", label: "Publicados", empty: "No hay trámites publicados." },
  { value: "borradores", label: "Borradores", empty: "No hay borradores." },
  { value: "eliminados", label: "Eliminados", empty: "No hay trámites eliminados." },
] as const;

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
  } catch {
    return "";
  }
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function StatusBadge({ item }: { item: ListItem }) {
  if (item.deletedAt) return <span className="badge badge-danger">Eliminado</span>;
  return item.published
    ? <span className="badge badge-success">Publicado</span>
    : <span className="badge badge-warning">Borrador</span>;
}

export function TramitesAdminList({
  items,
  isAdmin,
  areaSlug,
  createHref,
}: {
  items: ListItem[];
  isAdmin: boolean;
  areaSlug?: string;
  createHref?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const catalog = useAreaWorkspace()?.areas ?? [];
  const [filter, setFilter] = useState<string>("todos");
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState<ListItem | null>(null);
  const [historyAction, setHistoryAction] = useState<"delete" | "purge">("delete");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();
  const [togglePending, startToggle] = useTransition();
  const [togglePendingId, setTogglePendingId] = useState<string | null>(null);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map(({ value }) => [value, items.filter((item) => isTramiteVisible(item, value)).length])),
    [items],
  );
  const needle = normalize(query);
  const visibleItems = items.filter(
    (item) => isTramiteVisible(item, filter) && (!needle || normalize(item.title).includes(needle)),
  );
  // Con un área elegida todas las filas son de esa área: la columna sobra.
  const showArea = !catalog.some((area) => area.slug === areaSlug);
  const activeFilter = FILTERS.find((entry) => entry.value === filter) ?? FILTERS[0];

  function askHistory(item: ListItem, action: "delete" | "purge") {
    setDialogError(null);
    setHistoryAction(action);
    setDeleting(item);
  }

  function confirmDelete() {
    if (!deleting) return;
    const id = deleting.id;
    startDelete(async () => {
      try {
        const res = await changeTramiteHistoryAction(id, historyAction);
        if (res.error) {
          setDialogError(res.error);
          return;
        }
        setDeleting(null);
        setDialogError(null);
        // La acción revalida la sección: la lista se actualiza sola.
        toast.success(historyAction === "delete" ? "Trámite eliminado" : "Trámite retirado");
      } catch {
        setDialogError("No se pudo completar la acción. Probá de nuevo.");
      }
    });
  }

  function togglePublished(item: ListItem) {
    if (togglePending) return;
    setTogglePendingId(item.id);
    startToggle(async () => {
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

  const createLink = createHref ? (
    <PendingLink href={createHref} variant="primary" className="btn btn-primary shrink-0">
      <IconPlus />
      <ShortLabel long="Nuevo trámite" short="Nuevo" />
    </PendingLink>
  ) : null;

  return (
    <section aria-label="Lista de trámites" className="space-y-3">
      {/* Sin trámites, pestañas y buscador no sirven: el vacío ya ofrece crear. */}
      {items.length > 0 ? <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
        <div className="tabs min-w-0 lg:flex-1" role="tablist" aria-label="Estado de los trámites">
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              className="tab"
              onClick={() => setFilter(value)}
            >
              {label}
              <span className="count">{counts[value]}</span>
            </button>
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <SearchInput
            value={query}
            onValueChange={setQuery}
            placeholder="Buscar por título"
            className="flex-1 lg:w-64 lg:flex-none"
          />
          {createLink}
        </div>
      </div> : null}

      {filter === "eliminados" && visibleItems.length > 0 ? (
        <p className="banner banner-info">
          Los trámites eliminados quedan solo para lectura. Solo el administrador puede retirarlos definitivamente.
        </p>
      ) : null}

      {visibleItems.length === 0 ? (
        <div className="card">
          {items.length === 0 ? (
            <EmptyState
              title="Todavía no hay trámites"
              description="Acá se listan los trámites del sitio: formularios, inscripciones, turnos y descargas de documentos."
              action={createLink ?? undefined}
            />
          ) : needle ? (
            <EmptyState
              title="Ningún trámite coincide con la búsqueda"
              description={`No encontramos títulos con “${query.trim()}” en ${activeFilter.label.toLowerCase()}.`}
              action={
                <button type="button" className="btn btn-secondary" onClick={() => setQuery("")}>
                  Limpiar búsqueda
                </button>
              }
            />
          ) : (
            <EmptyState
              title={activeFilter.empty}
            />
          )}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table stack-sm">
            <thead>
              <tr>
                <th scope="col">Trámite</th>
                <th scope="col">Tipo</th>
                {showArea ? <th scope="col">Área</th> : null}
                <th scope="col">Estado</th>
                <th scope="col">Recibidas</th>
                <th scope="col" className="cell-actions">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((item) => {
                const area = catalog.find((entry) => entry.slug === item.areaSlug);
                const href = `/tramites/${item.id}${areaSlug ? `?area=${encodeURIComponent(areaSlug)}` : ""}`;
                const editHref = `${href}${areaSlug ? "&" : "?"}editar=1`;
                const editable = item.canEdit !== false;
                const busy = togglePending && togglePendingId === item.id;
                const created = formatDate(item.createdAt);
                return (
                  <tr key={item.id} aria-busy={busy}>
                    <td>
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="relative block h-[52px] w-10 shrink-0 overflow-hidden rounded-md bg-[var(--muted-bg)]">
                          {item.imageUrl ? (
                            // URL remota del proxy público.
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                          ) : null}
                        </span>
                        <span className="min-w-0">
                          <Link
                            href={href}
                            className="block break-words font-medium text-[var(--foreground)] hover:text-[var(--accent-text)] hover:underline"
                          >
                            {item.title}
                          </Link>
                          <span className="block break-all text-xs text-[var(--muted)]">
                            {item.historicalOnly ? "Resultados históricos" : `/tramites/${item.slug}`}
                            {created ? ` · ${created}` : ""}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td data-label="Tipo" className="sm:whitespace-nowrap">{tramiteKindLabel(item.kind)}</td>
                    {showArea ? <td data-label="Área">{area?.name ?? item.areaSlug}</td> : null}
                    <td data-label="Estado">
                      <StatusBadge item={item} />
                    </td>
                    <td data-label="Recibidas" className="tabular-nums sm:whitespace-nowrap">
                      <span className="font-medium">{item.submissionCount ?? 0}</span>
                      {item.recentSubmissionCount ? (
                        <span className="ml-1.5 text-xs text-[var(--muted)]">
                          <ShortLabel long={`${item.recentSubmissionCount} en 7 días`} short={`+${item.recentSubmissionCount} (7 d)`} />
                        </span>
                      ) : null}
                    </td>
                    <td className="cell-actions">
                      <span className="inline-flex items-center gap-1">
                        <PendingLink
                          href={href}
                          className="btn btn-secondary btn-sm"
                          aria-label={`Abrir trámite: ${item.title}`}
                          busyLabel="Abriendo…"
                        >
                          Abrir
                        </PendingLink>
                        <MoreMenu
                          ariaLabel={`Más acciones: ${item.title}`}
                          className="btn btn-ghost btn-icon btn-sm"
                          actions={
                            item.deletedAt
                              ? [
                                  isAdmin && {
                                    label: "Retirar definitivamente",
                                    icon: <IconTrash />,
                                    danger: true,
                                    onSelect: () => askHistory(item, "purge"),
                                  },
                                ]
                              : editable
                                ? [
                                    { label: "Editar", icon: <IconEdit />, onSelect: () => router.push(editHref) },
                                    {
                                      label: item.published ? "Despublicar" : "Publicar",
                                      icon: item.published ? <IconEyeOff /> : <IconEye />,
                                      disabled: togglePending || deletePending,
                                      onSelect: () => togglePublished(item),
                                    },
                                    {
                                      label: "Eliminar",
                                      icon: <IconTrash />,
                                      danger: true,
                                      onSelect: () => askHistory(item, "delete"),
                                    },
                                  ]
                                : []
                          }
                        />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onClose={() => {
          if (!deletePending) setDeleting(null);
        }}
        onConfirm={confirmDelete}
        title={historyAction === "delete" ? "Eliminar trámite" : "Retirar definitivamente"}
        description={
          deleting
            ? historyAction === "purge"
              ? `“${deleting.title}” se retirará definitivamente. Esta acción no se puede deshacer. Si tiene solicitudes o reservas, el historial se conserva y el retiro se bloquea.`
              : `“${deleting.title}” dejará de aparecer en el sitio y quedará disponible solo para lectura.`
            : undefined
        }
        error={dialogError}
        pending={deletePending}
        intent="destructive"
        confirmButtonText={historyAction === "delete" ? "Eliminar" : "Retirar definitivamente"}
        pendingButtonText="Procesando…"
      />
    </section>
  );
}
