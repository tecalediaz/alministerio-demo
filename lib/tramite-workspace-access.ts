import {and,eq,inArray,sql,type SQL} from 'drizzle-orm';
import {siteTramites,siteTramiteSubmissions} from '@/db/schema';
import {type AreaAccessSession} from './auth/area-access';
export type TramiteReader=AreaAccessSession&{sub:string;accessVersion:number};
export {canViewTramites} from './auth/area-access';
/** The scope is a server-owned SQL expression, never a raw browser identifier. */
export function tramiteAreaReadWhere(actor:TramiteReader,scope:SQL):SQL {
 return sql`EXISTS(SELECT 1 FROM users actor WHERE actor.id=${actor.sub}::uuid
 AND actor.app_role::text=${actor.roleSlug} AND actor.registration_status='approved' AND actor.access_version=${actor.accessVersion}
 AND (actor.app_role IN ('admin','redes_sistemas') OR (actor.app_role IN ('area','general') AND EXISTS(
 SELECT 1 FROM user_area_memberships m WHERE m.user_id=actor.id AND m.area_slug=CASE WHEN ${scope}='general' THEN 'atencion-sede' ELSE ${scope} END))))`;
}
export function tramiteResultsWhere(actor:TramiteReader,id:string,areaSlug?:string){
 return and(sql`EXISTS(SELECT 1 FROM site_tramites result_tramite WHERE result_tramite.id=${id}::uuid AND result_tramite.kind IN ('form','inscripcion','turnos','actividad','documentos'))`,eq(siteTramiteSubmissions.tramiteId,id),tramiteAreaReadWhere(actor,sql`${siteTramiteSubmissions.areaSlug}`),areaSlug?eq(siteTramiteSubmissions.areaSlug,areaSlug):undefined)!;
}
export function currentTramiteReadWhere(actor:TramiteReader,areaSlug?:string){
 return and(areaSlug?eq(siteTramites.areaSlug,areaSlug):undefined,tramiteAreaReadWhere(actor,sql`${siteTramites.areaSlug}`))!;
}
/** Historical rows stay accessible to their original area without exposing the current area's private configuration. */
export function readableTramiteWhere(actor:TramiteReader,areaSlug?:string){
 const scope=currentTramiteReadWhere(actor,areaSlug);
 return and(inArray(siteTramites.kind,['form','inscripcion','turnos','actividad','documentos']),sql`(${scope} OR EXISTS(SELECT 1 FROM site_tramite_submissions historic WHERE historic.tramite_id=${siteTramites.id} ${areaSlug?sql`AND historic.area_slug=${areaSlug}`:sql``} AND ${tramiteAreaReadWhere(actor,sql`historic.area_slug`)}))`)!;
}
