import "server-only";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { siteTramites, siteTramiteSubmissions } from "@/db/schema";
import { canAccessArea } from "@/lib/auth/area-access";
import { getSession } from "@/lib/auth/session";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { isSubmissionId, type SubmissionFilters } from "@/lib/submission-tools";
import { tramiteKinds } from "@/lib/tramite-types";

export async function requireAreaAccess(areaSlug: string) {
  const session = await getSession();
  const areas = await loadAreaOptions();
  if (!session || areaSlug === "general" || !areas.some((area) => area.slug === areaSlug) || !canAccessArea(session, areaSlug, areas)) throw new Error("Sin permiso para esta área.");
  return session;
}

function scope(areaSlug: string, filters: SubmissionFilters) {
  return and(eq(siteTramiteSubmissions.areaSlug, areaSlug),
    filters.tramiteId ? eq(siteTramiteSubmissions.tramiteId, filters.tramiteId) : undefined,
    filters.start ? gte(siteTramiteSubmissions.createdAt, filters.start) : undefined,
    filters.end ? lt(siteTramiteSubmissions.createdAt, filters.end) : undefined);
}

/** Includes drafts and deleted records so their received results stay reachable. */
export async function listAreaTramites(areaSlug: string) {
  await requireAreaAccess(areaSlug);
  return getDb().select({ id: siteTramites.id, title: siteTramites.title, kind: siteTramites.kind,
    published: siteTramites.published, deletedAt: siteTramites.deletedAt, createdAt: siteTramites.createdAt })
    .from(siteTramites).where(and(eq(siteTramites.areaSlug, areaSlug), inArray(siteTramites.kind, [...tramiteKinds])))
    .orderBy(desc(siteTramites.createdAt), desc(siteTramites.id));
}

export async function getAreaTramite(areaSlug: string, id: string) {
  await requireAreaAccess(areaSlug);
  if (!isSubmissionId(id)) return null;
  const [row] = await getDb().select({ id: siteTramites.id, title: siteTramites.title, kind: siteTramites.kind })
    .from(siteTramites).where(and(eq(siteTramites.areaSlug, areaSlug), eq(siteTramites.id, id), inArray(siteTramites.kind, [...tramiteKinds]))).limit(1);
  return row ?? null;
}

export async function listAreaSubmissions(areaSlug: string, filters: SubmissionFilters) {
  await requireAreaAccess(areaSlug);
  const db = getDb();
  const [rows, counts] = await Promise.all([
    db.select({ id: siteTramiteSubmissions.id, tramiteTitle: siteTramiteSubmissions.tramiteTitle, createdAt: siteTramiteSubmissions.createdAt,
      fieldsSnapshot: siteTramiteSubmissions.fieldsSnapshot, answers: siteTramiteSubmissions.answers })
      .from(siteTramiteSubmissions).where(scope(areaSlug, filters))
      .orderBy(desc(siteTramiteSubmissions.createdAt), desc(siteTramiteSubmissions.id)).limit(50).offset((filters.page - 1) * 50),
    db.select({ count: sql<number>`count(*)::int` }).from(siteTramiteSubmissions).where(scope(areaSlug, filters)),
  ]);
  return { rows, total: counts[0]?.count ?? 0 };
}

export async function getAreaSubmission(areaSlug: string, id: string) {
  await requireAreaAccess(areaSlug);
  if (!isSubmissionId(id)) return null;
  const [row] = await getDb().select().from(siteTramiteSubmissions)
    .where(and(eq(siteTramiteSubmissions.areaSlug, areaSlug), eq(siteTramiteSubmissions.id, id))).limit(1);
  return row ?? null;
}

export async function listAreaExportRows(areaSlug: string, filters: SubmissionFilters) {
  await requireAreaAccess(areaSlug);
  if (!filters.tramiteId) throw new Error("Elegí un trámite para exportar.");
  return getDb().select().from(siteTramiteSubmissions).where(scope(areaSlug, filters))
    .orderBy(desc(siteTramiteSubmissions.createdAt), desc(siteTramiteSubmissions.id));
}
