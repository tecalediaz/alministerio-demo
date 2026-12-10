import {sql,type SQL} from 'drizzle-orm';
import {PgDialect} from 'drizzle-orm/pg-core';
import type {CalendarActor} from './calendar-access';
import type {CalendarEventKind} from './calendar-kinds';
import {calendarScopeGuard} from './calendar-scope-query';
export type CalendarWriteInput={title:string;description:string|null;link:string|null;kind:CalendarEventKind;startsAt:Date;endsAt:Date|null;allDay:boolean;source:'MANUAL'|'AI_ACCEPTED';areaSlug:string|null};
export type CalendarMutation={op:'create'|'update';id:string;data:CalendarWriteInput}|{op:'delete';id:string};
function compile(q:SQL){const x=new PgDialect().sqlToQuery(q);return {text:x.sql,values:x.params};}
export function buildCalendarMutationQuery(actor:CalendarActor,m:CalendarMutation,slugs:readonly string[]){
 if(m.op==='delete')return compile(sql`DELETE FROM al_calendar_events e WHERE e.id=${m.id}::uuid AND ${calendarScopeGuard(actor,sql`e.area_slug`,'write',slugs)} RETURNING id`);
 const d=m.data;
 if(m.op==='create')return buildCalendarBatchQuery(actor,[{id:m.id,data:d}],slugs);
 return compile(sql`UPDATE al_calendar_events e SET title=${d.title},description=${d.description},link=${d.link},kind=${d.kind}::al_calendar_event_kind,
 starts_at=${d.startsAt.toISOString()}::timestamptz,ends_at=${d.endsAt?.toISOString()??null}::timestamptz,all_day=${d.allDay},area_slug=${d.areaSlug},updated_at=now()
 WHERE e.id=${m.id}::uuid AND ${calendarScopeGuard(actor,sql`e.area_slug`,'write',slugs)} AND ${calendarScopeGuard(actor,sql`${d.areaSlug}::text`,'write',slugs)} RETURNING id`);
}
export function buildCalendarBatchQuery(actor:CalendarActor,items:{id:string;data:CalendarWriteInput}[],slugs:readonly string[]){
 if(!items.length||items.length>40)throw Error('Invalid batch size');
 const payload=items.map(({id,data:d})=>({id,title:d.title,description:d.description,link:d.link,kind:d.kind,starts_at:d.startsAt.toISOString(),ends_at:d.endsAt?.toISOString()??null,all_day:d.allDay,source:d.source,area_slug:d.areaSlug}));
 return compile(sql`WITH candidates AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(payload)}::jsonb) AS x(id uuid,title text,description text,link text,kind text,starts_at timestamptz,ends_at timestamptz,all_day boolean,source text,area_slug text))
 INSERT INTO al_calendar_events(id,title,description,link,kind,starts_at,ends_at,all_day,source,area_slug,created_by_user_id)
 SELECT x.id,x.title,x.description,x.link,x.kind::al_calendar_event_kind,x.starts_at,x.ends_at,x.all_day,x.source::al_calendar_event_source,x.area_slug,${actor.sub}::uuid FROM candidates x
 WHERE NOT EXISTS(SELECT 1 FROM candidates rejected WHERE NOT (${calendarScopeGuard(actor,sql`rejected.area_slug`,'write',slugs)})) RETURNING id`);
}
