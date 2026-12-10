import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DatePicker } from "@/components/datetime-pickers";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Select } from "@/components/select";
import { tramiteDateTimeLabel, tramiteKindLabel } from "@/components/tramites/tramite-labels";
import { ExportCsvButton } from "@/components/tramites/tramite-results";
import { ShortLabel } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import { AREA_SUBMISSIONS_PAGE_SIZE, listAreaSubmissions, listAreaTramites } from "@/lib/area-submissions";
import { areaSubmissionsHref, canViewAreaSubmissions } from "@/lib/area-submissions-access";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { getSession } from "@/lib/auth/session";
import { parseSubmissionFilters, type SubmissionFilters } from "@/lib/submission-tools";

export const dynamic = "force-dynamic";

type Search = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || undefined;

/** Consulta (sin edición) de lo que llegó por el sitio a un área: lista, filtros y descarga. */
export default async function AreaSubmissionsPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const { slug } = await params;
  const search = await searchParams;
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(areaSubmissionsHref(slug))}`);
  const areas = await loadAreaOptions();
  if (!canViewAreaSubmissions(session, slug, areas)) notFound();
  const areaName = areas.find((area) => area.slug === slug)?.name ?? slug;

  const raw = { tramite: one(search.tramite), desde: one(search.desde), hasta: one(search.hasta), pagina: one(search.pagina) };
  let filters: SubmissionFilters;
  let filterError: string | undefined;
  try {
    filters = parseSubmissionFilters(raw);
  } catch (error) {
    filterError = error instanceof Error ? error.message : "Revisá los filtros.";
    filters = parseSubmissionFilters({ pagina: raw.pagina });
  }
  const [tramites, { rows, total }] = await Promise.all([listAreaTramites(slug), listAreaSubmissions(slug, filters)]);
  const chosen = filters.tramiteId ? tramites.find((tramite) => tramite.id === filters.tramiteId) : undefined;
  const filtered = Boolean(filters.tramiteId || filters.start || filters.end);

  const query = new URLSearchParams();
  if (!filterError) {
    if (raw.tramite) query.set("tramite", raw.tramite);
    if (raw.desde) query.set("desde", raw.desde);
    if (raw.hasta) query.set("hasta", raw.hasta);
  }
  const base = areaSubmissionsHref(slug);
  const pageHref = (page: number) => {
    const next = new URLSearchParams(query);
    if (page > 1) next.set("pagina", String(page));
    return `${base}${next.size ? `?${next}` : ""}`;
  };
  const pages = Math.max(1, Math.ceil(total / AREA_SUBMISSIONS_PAGE_SIZE));
  const exportHref = `/api/areas/${encodeURIComponent(slug)}/export?${query}`;
  const firstShown = (filters.page - 1) * AREA_SUBMISSIONS_PAGE_SIZE + 1;

  return (
    <div className="space-y-4 pb-12">
      <PageHeader
        title="Solicitudes recibidas"
        description={`${areaName} · Solo consulta`}
        backHref="/"
        backLabel="Inicio"
        actions={
          chosen && total > 0 ? (
            <ExportCsvButton href={exportHref} filename={`resultados-${slug}-${chosen.id}.csv`} />
          ) : null
        }
      />

      <form method="get" action={base} className="card card-body flex flex-wrap items-end gap-2">
        <div className="min-w-0 basis-full sm:basis-auto sm:flex-1">
          <label className="field-label" id="solicitudes-tramite-label">Trámite</label>
          <Select
            name="tramite"
            defaultValue={filterError ? "" : raw.tramite ?? ""}
            aria-labelledby="solicitudes-tramite-label"
            placeholder="Todos los trámites"
            options={[
              { value: "", label: "Todos los trámites" },
              ...tramites.map((tramite) => ({ value: tramite.id, label: `${tramite.title} (${tramite.total})` })),
            ]}
          />
        </div>
        <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
          <label className="field-label" htmlFor="solicitudes-desde">Desde</label>
          <DatePicker compact id="solicitudes-desde" name="desde" defaultValue={filterError ? "" : raw.desde ?? ""} placeholder="Sin límite" />
        </div>
        <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
          <label className="field-label" htmlFor="solicitudes-hasta">Hasta</label>
          <DatePicker compact id="solicitudes-hasta" name="hasta" defaultValue={filterError ? "" : raw.hasta ?? ""} placeholder="Sin límite" />
        </div>
        <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
          <button type="submit" className="btn btn-secondary">Filtrar</button>
          {filtered ? (
            <Link href={base} className="btn btn-ghost">
              <ShortLabel long="Quitar filtros" short="Quitar" />
            </Link>
          ) : null}
        </div>
        {filterError ? (
          <p role="alert" className="field-error basis-full">{filterError} Se muestran todas las solicitudes.</p>
        ) : !chosen && total > 0 ? (
          <p className="field-help basis-full">Para descargar el CSV, elegí un trámite.</p>
        ) : null}
      </form>

      {rows.length === 0 ? (
        <div className="card">
          <EmptyState
            title={filtered ? "No hay solicitudes con esos filtros" : "Todavía no llegaron solicitudes"}
            description={filtered ? "Probá con otro trámite u otras fechas." : "Cuando alguien complete un trámite de esta área en el sitio, aparece acá."}
          />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table stack-sm">
            <caption className="sr-only">Solicitudes de {areaName}</caption>
            <thead>
              <tr>
                <th scope="col">Persona</th>
                <th scope="col">Trámite</th>
                <th scope="col">Recibida</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="min-w-0">
                    <Link href={areaSubmissionsHref(slug, row.id)} className="font-medium hover:underline [overflow-wrap:anywhere]">
                      {row.personName || "Solicitud recibida"}
                    </Link>
                  </td>
                  <td data-label="Trámite" className="min-w-0 [overflow-wrap:anywhere]">
                    {row.tramiteTitle}
                    {(() => {
                      const kind = tramites.find((tramite) => tramite.id === row.tramiteId)?.kind;
                      return kind ? <span className="block text-xs text-[var(--muted)]">{tramiteKindLabel(kind)}</span> : null;
                    })()}
                  </td>
                  <td data-label="Recibida" className="sm:whitespace-nowrap">
                    <time dateTime={row.createdAt}>{tramiteDateTimeLabel(row.createdAt)}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination
        prevHref={filters.page > 1 ? pageHref(filters.page - 1) : null}
        nextHref={filters.page < pages ? pageHref(filters.page + 1) : null}
        summary={total > 0 ? `${firstShown}–${Math.min(total, firstShown + rows.length - 1)} de ${total}` : undefined}
      />
    </div>
  );
}
