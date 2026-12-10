import "server-only";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { siteTramites, siteTramiteSubmissions } from "@/db/schema";
import { canViewAreaSubmissions } from "@/lib/area-submissions-access";
import { getSession } from "@/lib/auth/session";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { registeredPersonName } from "@/lib/registration-receipt";
import { isSubmissionId, type SubmissionFilters } from "@/lib/submission-tools";
import { tramiteKinds } from "@/lib/tramite-kinds";
import type { SiteTramiteKind } from "@/app/actions/tramites";

export const AREA_SUBMISSIONS_PAGE_SIZE = 50;

/** Consulta de solicitudes: Administración y quienes tienen el área asignada (ver `canViewAreaSubmissions`). */
export async function requireAreaAccess(areaSlug: string) {
  const [session, areas] = await Promise.all([getSession(), loadAreaOptions()]);
  if (!session || !canViewAreaSubmissions(session, areaSlug, areas)) throw new Error("Sin permiso para esta área.");
  return session;
}

function scope(areaSlug: string, filters: SubmissionFilters) {
  return and(eq(siteTramiteSubmissions.areaSlug, areaSlug),
    filters.tramiteId ? eq(siteTramiteSubmissions.tramiteId, filters.tramiteId) : undefined,
    filters.start ? gte(siteTramiteSubmissions.createdAt, filters.start) : undefined,
    filters.end ? lt(siteTramiteSubmissions.createdAt, filters.end) : undefined);
}

/**
 * Trámites que recibieron solicitudes en el área (incluye borradores, archivados y eliminados,
 * así sus resultados siguen a mano). El título es el último con el que llegó una solicitud.
 */
export async function listAreaTramites(areaSlug: string) {
  await requireAreaAccess(areaSlug);
  const result = await getDb().execute<{ id: string; title: string; kind: string; total: number }>(sql`
    SELECT s.tramite_id AS id,
      (array_agg(s.tramite_title ORDER BY s.created_at DESC))[1] AS title,
      t.kind::text AS kind,
      count(*)::int AS total
    FROM site_tramite_submissions s
    JOIN site_tramites t ON t.id = s.tramite_id
    WHERE s.area_slug = ${areaSlug} AND t.kind IN ('form','inscripcion','turnos','actividad','documentos')
    GROUP BY s.tramite_id, t.kind
    ORDER BY max(s.created_at) DESC`);
  return result.rows.map((row) => ({ id: String(row.id), title: String(row.title), kind: String(row.kind) as SiteTramiteKind, total: Number(row.total) }));
}

export async function getAreaTramite(areaSlug: string, id: string) {
  await requireAreaAccess(areaSlug);
  if (!isSubmissionId(id)) return null;
  const [row] = await getDb().select({ id: siteTramites.id, title: siteTramites.title, kind: siteTramites.kind })
    .from(siteTramites).where(and(eq(siteTramites.areaSlug, areaSlug), eq(siteTramites.id, id), inArray(siteTramites.kind, [...tramiteKinds]))).limit(1);
  return row ?? null;
}

/** Página de solicitudes: solo lo que muestra la lista (sin el formulario completo de cada fila). */
export async function listAreaSubmissions(areaSlug: string, filters: SubmissionFilters) {
  await requireAreaAccess(areaSlug);
  const db = getDb();
  const [rows, counts] = await Promise.all([
    db.select({ id: siteTramiteSubmissions.id, tramiteId: siteTramiteSubmissions.tramiteId, tramiteTitle: siteTramiteSubmissions.tramiteTitle,
      createdAt: siteTramiteSubmissions.createdAt, fieldsSnapshot: siteTramiteSubmissions.fieldsSnapshot, answers: siteTramiteSubmissions.answers })
      .from(siteTramiteSubmissions).where(scope(areaSlug, filters))
      .orderBy(desc(siteTramiteSubmissions.createdAt), desc(siteTramiteSubmissions.id))
      .limit(AREA_SUBMISSIONS_PAGE_SIZE).offset((filters.page - 1) * AREA_SUBMISSIONS_PAGE_SIZE),
    db.select({ count: sql<number>`count(*)::int` }).from(siteTramiteSubmissions).where(scope(areaSlug, filters)),
  ]);
  return {
    rows: rows.map((row) => ({
      id: row.id,
      tramiteId: row.tramiteId,
      tramiteTitle: row.tramiteTitle,
      createdAt: row.createdAt.toISOString(),
      personName: registeredPersonName(row.fieldsSnapshot, row.answers),
    })),
    total: counts[0]?.count ?? 0,
  };
}

export async function getAreaSubmission(areaSlug: string, id: string) {
  await requireAreaAccess(areaSlug);
  if (!isSubmissionId(id)) return null;
  const [row] = await getDb().select({ submission: siteTramiteSubmissions, kind: siteTramites.kind })
    .from(siteTramiteSubmissions)
    .innerJoin(siteTramites, eq(siteTramites.id, siteTramiteSubmissions.tramiteId))
    .where(and(eq(siteTramiteSubmissions.areaSlug, areaSlug), eq(siteTramiteSubmissions.id, id))).limit(1);
  return row ? { ...row.submission, kind: row.kind } : null;
}

export async function listAreaExportRows(areaSlug: string, filters: SubmissionFilters) {
  await requireAreaAccess(areaSlug);
  if (!filters.tramiteId) throw new Error("Elegí un trámite para exportar.");
  return getDb().select().from(siteTramiteSubmissions).where(scope(areaSlug, filters))
    .orderBy(desc(siteTramiteSubmissions.createdAt), desc(siteTramiteSubmissions.id));
}
