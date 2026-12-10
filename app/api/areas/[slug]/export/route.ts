import { getSession } from "@/lib/auth/session";
import { listAreaExportRows } from "@/lib/area-submissions";
import { canViewAreaSubmissions } from "@/lib/area-submissions-access";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { exportSubmissionsCsv, parseSubmissionFilters } from "@/lib/submission-tools";

export const dynamic = "force-dynamic";
/** CSV de las solicitudes de un trámite en un área: Administración y quienes tienen el área asignada. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  if (!session) return Response.json({ error: "Iniciá sesión." }, { status: 401 });
  const areas = await loadAreaOptions();
  if (!canViewAreaSubmissions(session, slug, areas)) return Response.json({ error: "Sin permiso." }, { status: 403 });
  const q = new URL(request.url).searchParams;
  let filters;
  try { filters = parseSubmissionFilters({ tramite: q.get("tramite") || undefined, desde: q.get("desde") || undefined, hasta: q.get("hasta") || undefined }); } catch { return Response.json({ error: "Filtros inválidos." }, { status: 400 }); }
  if (!filters.tramiteId) return Response.json({ error: "Elegí un trámite." }, { status: 400 });
  const rows = await listAreaExportRows(slug, filters);
  return new Response(exportSubmissionsCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="resultados-${slug}-${filters.tramiteId}.csv"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
