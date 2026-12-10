import type {SessionPayload} from '@/lib/auth/session';
import type {AreaOption} from '@/lib/areas/catalog';
export type CalendarActor=Pick<SessionPayload,'sub'|'roleSlug'|'accessVersion'|'areaMemberships'>;
export type CalendarSelection={kind:'all'}|{kind:'general'}|{kind:'area';areaSlug:string};
const AREA_SLUG_PATTERN=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function canReadCalendarScope(actor:CalendarActor,scope:string|null,areas:readonly AreaOption[]):boolean {
 const privileged=['admin','redes_sistemas'].includes(actor.roleSlug);
 if(scope!==null&&!areas.some(area=>area.slug===scope)&&!(privileged&&AREA_SLUG_PATTERN.test(scope)))return false;
 if(privileged)return true;
 if(!['area','general'].includes(actor.roleSlug))return false;
 return scope===null?actor.roleSlug==='general':actor.areaMemberships.some(m=>m.areaSlug===scope);
}
export function canEditCalendarScope(actor:CalendarActor,scope:string|null,areas:readonly AreaOption[]):boolean {
 return actor.roleSlug!=='general'&&canReadCalendarScope(actor,scope,areas);
}
export function resolveCalendarSelection(actor:CalendarActor,raw:unknown,areas:readonly AreaOption[]):{ok:true;selection:CalendarSelection}|{ok:false;error:string}{
 const fail={ok:false as const,error:'No tenés acceso a esa agenda.'};
 if(!raw||typeof raw!=='object')return fail;
 const r=raw as Record<string,unknown>;
 if(r.kind==='all'&&['area','general','admin','redes_sistemas'].includes(actor.roleSlug))return {ok:true,selection:{kind:'all'}};
 if(r.kind==='general'&&canReadCalendarScope(actor,null,areas))return {ok:true,selection:{kind:'general'}};
 if(r.kind==='area'&&typeof r.areaSlug==='string'&&canReadCalendarScope(actor,r.areaSlug,areas))return {ok:true,selection:{kind:'area',areaSlug:r.areaSlug}};
 return fail;
}
