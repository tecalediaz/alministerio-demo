import {sql,type SQL} from 'drizzle-orm';
import {alCalendarEvents} from '@/db/schema';
import type {CalendarActor,CalendarSelection} from './calendar-access';
/** Logical fragment for tests and for avoiding `IN ()`. An empty list is false. */
export function knownSlugClause(slugs:readonly string[]):string {
 if(slugs.length===0)return 'false';
 return `IN (${slugs.join(',')})`;
}
/** Live DB membership and actor version are checked inside every read/write statement. */
export function calendarScopeGuard(actor:CalendarActor,scope:SQL,mode:'read'|'write',slugs:readonly string[]):SQL {
 const known=slugs.length===0?sql`false`:sql`${scope} IN (${sql.join(slugs.map(slug=>sql`${slug}`),sql`, `)})`;
 return sql`EXISTS(SELECT 1 FROM users actor WHERE actor.id=${actor.sub}::uuid
 AND actor.app_role::text=${actor.roleSlug} AND actor.registration_status='approved' AND actor.access_version=${actor.accessVersion}
 AND (
 actor.app_role IN ('admin','redes_sistemas') OR
 (actor.app_role='area' AND ${scope} IS NOT NULL AND ${known} AND EXISTS(SELECT 1 FROM user_area_memberships m WHERE m.user_id=actor.id AND m.area_slug=${scope}))
 ${mode==='read'?sql`OR (actor.app_role='general' AND (${scope} IS NULL OR (${known} AND EXISTS(SELECT 1 FROM user_area_memberships m WHERE m.user_id=actor.id AND m.area_slug=${scope}))))`:sql``}
 ))`;
}
export function calendarReadWhere(actor:CalendarActor,selection:CalendarSelection,slugs:readonly string[]):SQL {
 return sql`${calendarScopeGuard(actor,sql`${alCalendarEvents.areaSlug}`,'read',slugs)} AND ${selection.kind==='all'?sql`true`:selection.kind==='general'?sql`${alCalendarEvents.areaSlug} IS NULL`:sql`${alCalendarEvents.areaSlug}=${selection.areaSlug}`}`;
}
