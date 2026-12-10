import {sql} from 'drizzle-orm';import {PgDialect} from 'drizzle-orm/pg-core';
import {canReadCalendarScope,type CalendarActor} from './al-calendario/calendar-access';
import {calendarScopeGuard} from './al-calendario/calendar-scope-query';
type AreaChoice={slug:string;name:string};
/** El inicio cuenta solo lo recibido en estos días: recorre el índice por área y fecha, no todo el historial. */
export const AREA_DASHBOARD_RECENT_DAYS=30;
export type AreaDashboardSummary={areaSlug:string;areaName:string;published:number;drafts:number;requests:number;registrations:number;bookings:number};
export function buildAreaDashboardQuery(actor:CalendarActor,areas:readonly AreaChoice[],areaSlug?:string){
 if(areaSlug&&!canReadCalendarScope(actor,areaSlug,areas))throw Error('No tenés acceso a esa área.');
 const catalog=JSON.stringify(areas.map(a=>({slug:a.slug,name:a.name})));
 const slugs=areas.map(area=>area.slug);
 const q=new PgDialect().sqlToQuery(sql`WITH allowed AS (
 SELECT a.slug,a.name FROM jsonb_to_recordset(${catalog}::jsonb) a(slug text,name text)
 WHERE ${calendarScopeGuard(actor,sql`a.slug`,'read',slugs)} AND ${areaSlug?sql`a.slug=${areaSlug}`:sql`true`}
 ), tramites AS (
 SELECT t.area_slug,count(*) FILTER(WHERE t.published)::int published,count(*) FILTER(WHERE NOT t.published)::int drafts
 FROM site_tramites t JOIN allowed a ON a.slug=t.area_slug
 WHERE t.kind IN ('form','inscripcion','turnos','actividad','documentos') AND t.archived_at IS NULL AND t.deleted_at IS NULL GROUP BY t.area_slug
 ), received AS (
 SELECT s.area_slug,count(*) FILTER(WHERE t.kind='form')::int requests,
 count(*) FILTER(WHERE t.kind='inscripcion')::int registrations,
 count(*) FILTER(WHERE t.kind IN ('turnos','actividad'))::int bookings
 FROM site_tramite_submissions s JOIN allowed a ON a.slug=s.area_slug JOIN site_tramites t ON t.id=s.tramite_id
 WHERE s.created_at >= now() - interval '${sql.raw(String(AREA_DASHBOARD_RECENT_DAYS))} days' GROUP BY s.area_slug
 ) SELECT a.slug AS "areaSlug",a.name AS "areaName",coalesce(t.published,0)::int published,coalesce(t.drafts,0)::int drafts,
 coalesce(r.requests,0)::int requests,coalesce(r.registrations,0)::int registrations,coalesce(r.bookings,0)::int bookings
 FROM allowed a LEFT JOIN tramites t ON t.area_slug=a.slug LEFT JOIN received r ON r.area_slug=a.slug ORDER BY a.name`);
 return {text:q.sql,values:q.params};
}

/** Misma condición que el WHERE de listAlCalendarEventsInRange: el evento corta [start, end). */
export function calendarEventOverlapsRange(
  event: { startsAt: string; endsAt: string | null },
  rangeStart: Date,
  rangeEnd: Date,
): boolean {
  const starts = Date.parse(event.startsAt);
  const startMs = rangeStart.getTime();
  const endMs = rangeEnd.getTime();
  if (!(starts < endMs)) return false;
  if (event.endsAt == null) return starts >= startMs;
  return Date.parse(event.endsAt) >= startMs;
}
