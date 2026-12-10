import { desc, eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/ui/pagination";
import { getDb } from "@/db";
import { siteTramiteEmailJobs, siteTramiteSubmissions } from "@/db/schema";
import { areaSubmissionsHref } from "@/lib/area-submissions-access";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { getSession } from "@/lib/auth/session";
import { getEmailConfig } from "@/lib/email";
import { NOTICE_FILTERS, NoticesTable, type NoticeFilter, type NoticeRow } from "./notices-table";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Solo se leen `pagina` y `estado`: otros parámetros (por ejemplo `?desde=`) no rompen la página. */
function readPage(value: string | string[] | undefined): number {
  const page = Number(Array.isArray(value) ? value[0] : value ?? 1);
  return Number.isSafeInteger(page) && page > 0 ? Math.min(page, 1000000) : 1;
}
function readFilter(value: string | string[] | undefined): NoticeFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  return NOTICE_FILTERS.some((item) => item.key === raw) ? (raw as NoticeFilter) : "all";
}

export default async function NoticesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getSession();
  if (!session || session.roleSlug !== "admin") notFound();

  let configError: string | undefined;
  try {
    getEmailConfig();
  } catch (error) {
    configError = error instanceof Error ? error.message : "Configuración incompleta.";
  }

  const search = await searchParams;
  const page = readPage(search.pagina);
  const filter = readFilter(search.estado);
  const db = getDb();
  // El filtro por estado se aplica en la base: cubre todos los avisos, no solo los de esta página.
  const [fetched, grouped, areas] = await Promise.all([
    db
      .select({
        job: siteTramiteEmailJobs,
        tramiteId: siteTramiteSubmissions.tramiteId,
        tramiteTitle: siteTramiteSubmissions.tramiteTitle,
        areaSlug: siteTramiteSubmissions.areaSlug,
      })
      .from(siteTramiteEmailJobs)
      .innerJoin(siteTramiteSubmissions, eq(siteTramiteSubmissions.id, siteTramiteEmailJobs.submissionId))
      .where(filter === "all" ? undefined : eq(siteTramiteEmailJobs.status, filter))
      .orderBy(desc(siteTramiteEmailJobs.updatedAt), desc(siteTramiteEmailJobs.id))
      .limit(PAGE_SIZE + 1)
      .offset((page - 1) * PAGE_SIZE),
    db
      .select({ status: siteTramiteEmailJobs.status, count: sql<number>`count(*)::int` })
      .from(siteTramiteEmailJobs)
      .groupBy(siteTramiteEmailJobs.status),
    loadAreaOptions(),
  ]);
  const areaNames = new Map(areas.map((area) => [area.slug, area.name]));
  const counts: Record<NoticeFilter, number> = { all: 0, pending: 0, processing: 0, sent: 0, failed: 0 };
  for (const row of grouped) {
    counts.all += Number(row.count);
    if (row.status in counts) counts[row.status as NoticeFilter] += Number(row.count);
  }

  const jobs: NoticeRow[] = fetched.slice(0, PAGE_SIZE).map(({ job, tramiteTitle, areaSlug }) => ({
    id: job.id,
    recipient: job.recipient,
    status: job.status,
    attempts: job.attempts,
    updatedAt: dateFormat.format(job.updatedAt),
    updatedAtIso: job.updatedAt.toISOString(),
    lastError: job.lastError,
    tramiteTitle,
    areaName: areaNames.get(areaSlug) ?? areaSlug,
    submissionHref: areaSubmissionsHref(areaSlug, job.submissionId),
  }));

  const hrefFor = (next: { page?: number; filter?: NoticeFilter }) => {
    const query = new URLSearchParams();
    const nextFilter = next.filter ?? filter;
    if (nextFilter !== "all") query.set("estado", nextFilter);
    if (next.page && next.page > 1) query.set("pagina", String(next.page));
    return `/avisos${query.size ? `?${query}` : ""}`;
  };
  const prevHref = page > 1 ? hrefFor({ page: page - 1 }) : null;
  const nextHref = fetched.length > PAGE_SIZE ? hrefFor({ page: page + 1 }) : null;
  const filterHrefs = Object.fromEntries(NOTICE_FILTERS.map((item) => [item.key, hrefFor({ filter: item.key })])) as Record<NoticeFilter, string>;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Avisos de formularios"
        description="Correos que avisan cada formulario recibido y cómo salió el envío."
      />

      {configError ? (
        <p role="alert" className="banner banner-danger">{configError}</p>
      ) : null}

      {counts.all === 0 ? (
        <div className="card">
          <EmptyState
            title="No hay avisos registrados"
            description="Cuando alguien envíe un formulario del sitio, el correo de aviso aparece acá con su estado."
          />
        </div>
      ) : (
        <NoticesTable jobs={jobs} filter={filter} counts={counts} filterHrefs={filterHrefs} page={page} />
      )}

      <Pagination prevHref={prevHref} nextHref={nextHref} summary={prevHref || nextHref ? `Página ${page}` : undefined} />
    </div>
  );
}
