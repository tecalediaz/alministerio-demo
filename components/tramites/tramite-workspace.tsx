"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useTransition, type MouseEvent } from "react";
import { setTramitePublishedAction, type SiteTramiteDTO } from "@/app/actions/tramites";
import { useAreaWorkspace } from "@/components/areas/area-workspace-provider";
import { PageHeader } from "@/components/page-header";
import { IconEdit, IconEye, IconEyeOff } from "@/components/ui/icons";
import { MoreMenu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import type { SiteTramiteFormField } from "@/lib/site-tramites";
import { tramiteKindLabel } from "./tramite-labels";
import { TramiteOverview } from "./tramite-overview";
import { TramiteResults, type ResultsRange, type TramiteResult } from "./tramite-results";

// El editor (y lo que arrastra) se descarga solo cuando se abre la pestaña Editar.
const TramiteEditor = dynamic(() => import("./tramite-editor").then((module) => module.TramiteEditor), {
  ssr: false,
  loading: () => <p className="card card-body text-[13px] text-[var(--muted)]" role="status">Cargando el editor…</p>,
});

export type { TramiteResult } from "./tramite-results";

type Tab = "resultados" | "ficha" | "editar";

function StatusBadge({ item, historicalOnly }: { item: SiteTramiteDTO; historicalOnly: boolean }) {
  if (historicalOnly) return <span className="badge">Histórico</span>;
  if (item.deletedAt) return <span className="badge badge-danger">Eliminado</span>;
  if (item.archivedAt) return <span className="badge">Archivado</span>;
  return item.published
    ? <span className="badge badge-success">Publicado</span>
    : <span className="badge badge-warning">Borrador</span>;
}

export function TramiteWorkspace({
  item,
  canEdit,
  historicalOnly,
  results,
  forms,
  selected,
  total,
  page,
  areaSlug,
  range,
  backHref,
  areaOptions,
  storageReady,
  showArea,
  initialEditing = false,
}: {
  item: SiteTramiteDTO;
  canEdit: boolean;
  historicalOnly: boolean;
  results: TramiteResult[];
  forms: SiteTramiteFormField[][];
  selected: TramiteResult | null;
  total: number;
  page: number;
  areaSlug?: string;
  range: ResultsRange;
  backHref: string;
  areaOptions: { slug: string; name: string }[];
  storageReady: boolean;
  showArea: boolean;
  initialEditing?: boolean;
}) {
  const toast = useToast();
  const context = useAreaWorkspace();
  const receivesResults = item.kind !== "documentos";
  const [tab, setTab] = useState<Tab>(
    selected ? "resultados" : initialEditing && canEdit ? "editar" : receivesResults ? "resultados" : "ficha",
  );
  // El editor se monta al abrirlo y queda montado: cambiar de pestaña no pierde lo escrito.
  const [editorOpened, setEditorOpened] = useState(tab === "editar");
  const [editorKey, setEditorKey] = useState(0);
  const [publishPending, startPublish] = useTransition();

  // Las anclas #resultados y #solicitud-<id> viven en la pestaña Resultados.
  useEffect(() => {
    const hash = window.location.hash;
    if (hash !== "#resultados" && !hash.startsWith("#solicitud-")) return;
    setTab("resultados");
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [page]);

  const params = new URLSearchParams(areaSlug ? { area: areaSlug } : {});
  if (range.desde) params.set("desde", range.desde);
  if (range.hasta) params.set("hasta", range.hasta);
  const pageHref = (n: number) => {
    const query = new URLSearchParams(params);
    query.set("pagina", String(n));
    return `/tramites/${item.id}?${query}#resultados`;
  };
  const exportHref = `/api/tramites/${item.id}/export${params.size ? `?${params}` : ""}`;
  const areaName = context?.areas.find((area) => area.slug === item.areaSlug)?.name ?? item.areaSlug;

  function openTab(next: Tab) {
    if (next === "editar") setEditorOpened(true);
    setTab(next);
  }

  function togglePublished() {
    if (publishPending) return;
    startPublish(async () => {
      try {
        const res = await setTramitePublishedAction(item.id, !item.published);
        if (res.error) {
          toast.error(res.error);
          return;
        }
        // La acción revalida esta ruta: la pantalla se actualiza sola.
        toast.success(item.published ? "Trámite despublicado" : "Trámite publicado");
      } catch {
        toast.error("No se pudo actualizar la publicación. Probá de nuevo.");
      }
    });
  }

  // "Volver" respeta la guardia de cambios sin guardar del editor.
  function guardBack(event: MouseEvent<HTMLDivElement>) {
    if (!context || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target as HTMLElement).closest("a.back-link")) return;
    if (context.holdUnsavedNavigation(backHref)) event.preventDefault();
  }

  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: "resultados", label: "Resultados", count: total },
    { value: "ficha", label: "Ficha" },
    ...(canEdit ? [{ value: "editar" as const, label: "Editar" }] : []),
  ];

  return (
    <div className="space-y-4 pb-6">
      <div onClickCapture={guardBack}>
        <PageHeader
          title={item.title}
          backHref={backHref}
          className="[&_h1]:break-words"
          description={
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="badge">{tramiteKindLabel(item.kind)}</span>
              <StatusBadge item={item} historicalOnly={historicalOnly} />
              <span>{areaName}</span>
            </span>
          }
          actions={
            canEdit ? (
              <>
                {tab !== "editar" ? (
                  <button type="button" className="btn btn-primary" onClick={() => openTab("editar")}>
                    <IconEdit />
                    Editar
                  </button>
                ) : null}
                <MoreMenu
                  ariaLabel="Más acciones del trámite"
                  className="btn btn-secondary btn-icon"
                  actions={[
                    !item.deletedAt && {
                      label: item.published ? "Despublicar" : "Publicar",
                      icon: item.published ? <IconEyeOff /> : <IconEye />,
                      disabled: publishPending,
                      onSelect: togglePublished,
                    },
                  ]}
                />
              </>
            ) : undefined
          }
        />
      </div>

      <div className="tabs" role="tablist" aria-label="Secciones del trámite">
        {tabs.map(({ value, label, count }) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`tramite-tab-${value}`}
            aria-selected={tab === value}
            aria-controls={`tramite-panel-${value}`}
            className="tab"
            onClick={() => openTab(value)}
          >
            {label}
            {count !== undefined ? <span className="count">{count}</span> : null}
          </button>
        ))}
      </div>

      <div id="tramite-panel-resultados" role="tabpanel" aria-labelledby="tramite-tab-resultados" hidden={tab !== "resultados"}>
        <TramiteResults
          item={item}
          results={results}
          forms={forms}
          selected={selected}
          total={total}
          page={page}
          range={range}
          filterAction={`/tramites/${item.id}`}
          filterHidden={areaSlug ? { area: areaSlug } : {}}
          showArea={showArea}
          exportHref={exportHref}
          pageHref={pageHref}
        />
      </div>

      <div id="tramite-panel-ficha" role="tabpanel" aria-labelledby="tramite-tab-ficha" hidden={tab !== "ficha"}>
        <TramiteOverview item={item} historicalOnly={historicalOnly} canEdit={canEdit} />
      </div>

      {canEdit && editorOpened ? (
        <div id="tramite-panel-editar" role="tabpanel" aria-labelledby="tramite-tab-editar" hidden={tab !== "editar"}>
          <TramiteEditor
            key={editorKey}
            item={item}
            areaOptions={areaOptions}
            storageReady={storageReady}
            onCancel={() => {
              // Cancelar descarta lo escrito: se vuelve a montar el formulario con lo guardado.
              setEditorKey((value) => value + 1);
              setEditorOpened(false);
              setTab("ficha");
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
