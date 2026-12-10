import 'server-only';
import {and,desc,eq,gte,inArray,lt,sql,type SQL} from 'drizzle-orm';
import {getDb} from '@/db';
import {siteTramites,siteTramiteSubmissions} from '@/db/schema';
import {getSession} from './auth/session';
import {canAccessArea,canManageAreaTramites} from './auth/area-access';
import {loadAreaOptions} from './areas/runtime';
import {paginaWebOpenTo} from './pagina-web';
import {canViewTramites,currentTramiteReadWhere,readableTramiteWhere,tramiteAreaReadWhere,tramiteResultsWhere,type TramiteReader} from './tramite-workspace-access';
import {toTramiteDTO} from './tramite-dto';
import {isSubmissionId} from './submission-tools';
import {tramiteKinds} from './tramite-types';
import type {SiteTramiteFormField} from './site-tramites';
import type {SiteTramiteDTO,SiteTramiteListItem} from '@/app/actions/tramites';
export type TramiteWorkspaceListItem=SiteTramiteListItem&{canEdit:boolean;historicalOnly:boolean;submissionCount:number;recentSubmissionCount:number};
/** Página de resultados y rango de fechas opcional ([start, end)). */
export type WorkspaceResultFilters={page:number;start?:Date;end?:Date};
/** Página Web (trámites y sus resultados) es solo para Administración, también en el servidor. */
export async function requireTramiteReader(areaSlug?:string){
 const sessionPromise=getSession();
 const areasPromise=loadAreaOptions();
 const [session,areas]=await Promise.all([sessionPromise,areasPromise]);
 if(!session||!paginaWebOpenTo(session.roleSlug)||!canViewTramites(session,areas)||areaSlug&&!canAccessArea(session,areaSlug,areas))throw Error('Sin acceso a los trámites de esta área.');
 return session;
}
async function latestHistoricalSnapshots(session:TramiteReader,ids:string[],areaSlug?:string){
 const snapshots=new Map<string,{title:string;areaSlug:string}>();
 if(!ids.length)return snapshots;
 const result=await getDb().execute<{tramite_id:string;tramite_title:string;area_slug:string}>(sql`
  SELECT DISTINCT ON (tramite_id) tramite_id, tramite_title, area_slug
  FROM site_tramite_submissions
  WHERE tramite_id IN (${sql.join(ids.map((id)=>sql`${id}::uuid`), sql`, `)})
    AND EXISTS (SELECT 1 FROM site_tramites result_tramite WHERE result_tramite.id = site_tramite_submissions.tramite_id AND result_tramite.kind IN ('form','inscripcion','turnos','actividad','documentos'))
    AND ${tramiteAreaReadWhere(session, sql`area_slug`)}
    ${areaSlug?sql`AND area_slug = ${areaSlug}`:sql``}
  ORDER BY tramite_id, created_at DESC, id DESC`);
 for(const row of result.rows){
  if(typeof row.tramite_id==='string'&&typeof row.tramite_title==='string'&&typeof row.area_slug==='string')snapshots.set(row.tramite_id,{title:row.tramite_title,areaSlug:row.area_slug});
 }
 return snapshots;
}
/** Solicitudes recibidas por trámite: en total y en los últimos 7 días (usa el índice por trámite y fecha). */
async function submissionCounts(session:TramiteReader,ids:string[],areaSlug?:string){
 const counts=new Map<string,{total:number;recent:number}>();
 if(!ids.length)return counts;
 const rows=await getDb().select({tramiteId:siteTramiteSubmissions.tramiteId,total:sql<number>`count(*)::int`,
  recent:sql<number>`(count(*) FILTER (WHERE ${siteTramiteSubmissions.createdAt} >= now() - interval '7 days'))::int`})
  .from(siteTramiteSubmissions)
  .where(and(inArray(siteTramiteSubmissions.tramiteId,ids),tramiteAreaReadWhere(session,sql`${siteTramiteSubmissions.areaSlug}`),areaSlug?eq(siteTramiteSubmissions.areaSlug,areaSlug):undefined))
  .groupBy(siteTramiteSubmissions.tramiteId);
 for(const row of rows)counts.set(row.tramiteId,{total:Number(row.total),recent:Number(row.recent)});
 return counts;
}
export async function listWorkspaceTramites(areaSlug?:string):Promise<TramiteWorkspaceListItem[]>{
 const session=await requireTramiteReader(areaSlug);
 const areas=await loadAreaOptions();
 const rows=await getDb().select({id:siteTramites.id,slug:siteTramites.slug,title:siteTramites.title,kind:siteTramites.kind,areaSlug:siteTramites.areaSlug,published:siteTramites.published,imageUrl:siteTramites.imageUrl,archivedAt:siteTramites.archivedAt,deletedAt:siteTramites.deletedAt,createdAt:siteTramites.createdAt,
 currentReadable:currentTramiteReadWhere(session,areaSlug)}).from(siteTramites).where(readableTramiteWhere(session,areaSlug)).orderBy(desc(siteTramites.updatedAt));
 const [snapshots,counts]=await Promise.all([
  latestHistoricalSnapshots(session,rows.flatMap((row)=>row.currentReadable===true?[]:[row.id]),areaSlug),
  submissionCounts(session,rows.map((row)=>row.id),areaSlug),
 ]);
 return rows.map(row=>{
  const current=row.currentReadable===true;
  const received=counts.get(row.id)??{total:0,recent:0};
  const tally={submissionCount:received.total,recentSubmissionCount:received.recent};
  if(!current){const snapshot=snapshots.get(row.id);if(!snapshot)throw Error('Tu acceso cambió. Recargá la lista.');return {...row,...snapshot,...tally,slug:'',published:false,imageUrl:null,areaSlug:snapshot.areaSlug,archivedAt:row.archivedAt?.toISOString()??null,deletedAt:row.deletedAt?.toISOString()??null,createdAt:row.createdAt.toISOString(),canEdit:false,historicalOnly:true};}
  return {...row,...tally,archivedAt:row.archivedAt?.toISOString()??null,deletedAt:row.deletedAt?.toISOString()??null,createdAt:row.createdAt.toISOString(),canEdit:tramiteKinds.some(kind=>kind===row.kind)&&!row.deletedAt&&!row.archivedAt&&canManageAreaTramites(session,row.areaSlug,areas),historicalOnly:false};
 });
}
const resultColumns={id:siteTramiteSubmissions.id,areaSlug:siteTramiteSubmissions.areaSlug,tramiteTitle:siteTramiteSubmissions.tramiteTitle,createdAt:siteTramiteSubmissions.createdAt,fieldsSnapshot:siteTramiteSubmissions.fieldsSnapshot,answers:siteTramiteSubmissions.answers};
function dateWhere(filters:{start?:Date;end?:Date}):SQL|undefined{
 return and(filters.start?gte(siteTramiteSubmissions.createdAt,filters.start):undefined,filters.end?lt(siteTramiteSubmissions.createdAt,filters.end):undefined);
}
/**
 * Un solo viaje por el trámite: no se vuelve a leer para editarlo, y si quien lee ve todas
 * las inscripciones (sin filtros), el total de resultados es también el cupo ocupado.
 */
export async function loadWorkspaceTramite(id:string,areaSlug?:string,filters:WorkspaceResultFilters={page:1},selectedSubmission?:string){
 const session=await requireTramiteReader(areaSlug);if(!isSubmissionId(id))return null;
 const db=getDb();
 const [row]=await db.select({item:siteTramites,currentReadable:currentTramiteReadWhere(session,areaSlug)}).from(siteTramites).where(and(eq(siteTramites.id,id),readableTramiteWhere(session,areaSlug))).limit(1);
 if(!row)return null;
 const currentReadable=row.currentReadable===true;
 const kind=row.item.kind;
 const canEdit=currentReadable&&tramiteKinds.some(value=>value===kind)&&!row.item.deletedAt&&!row.item.archivedAt&&canManageAreaTramites(session,row.item.areaSlug,await loadAreaOptions());
 const allResults=tramiteResultsWhere(session,id,areaSlug);
 const filtered=Boolean(filters.start||filters.end);
 const resultWhere=filtered?and(allResults,dateWhere(filters))!:allResults;
 const totalCoversAll=!areaSlug&&!filtered&&(session.roleSlug==='admin'||session.roleSlug==='redes_sistemas');
 const wantSelected=selectedSubmission&&isSubmissionId(selectedSubmission)?selectedSubmission:undefined;
 const [results,counts,bookings,registrations,latest]=await Promise.all([
  db.select(resultColumns).from(siteTramiteSubmissions).where(resultWhere).orderBy(desc(siteTramiteSubmissions.createdAt),desc(siteTramiteSubmissions.id)).limit(50).offset((filters.page-1)*50),
  db.select({total:sql<number>`count(*)::int`}).from(siteTramiteSubmissions).where(resultWhere),
  canEdit&&(kind==='turnos'||kind==='actividad')
   ?db.select({slot:sql<string>`${siteTramiteSubmissions.answers}->>'reserva'`,count:sql<number>`count(*)::int`}).from(siteTramiteSubmissions).where(eq(siteTramiteSubmissions.tramiteId,id)).groupBy(sql`${siteTramiteSubmissions.answers}->>'reserva'`)
   :Promise.resolve(null),
  canEdit&&kind==='inscripcion'&&!totalCoversAll
   ?db.select({total:sql<number>`count(*)::int`}).from(siteTramiteSubmissions).where(eq(siteTramiteSubmissions.tramiteId,id))
   :Promise.resolve(null),
  currentReadable?Promise.resolve(null):db.select({tramiteTitle:siteTramiteSubmissions.tramiteTitle,areaSlug:siteTramiteSubmissions.areaSlug,fieldsSnapshot:siteTramiteSubmissions.fieldsSnapshot,createdAt:siteTramiteSubmissions.createdAt}).from(siteTramiteSubmissions).where(allResults).orderBy(desc(siteTramiteSubmissions.createdAt)).limit(1),
 ]);
 const total=counts[0]?.total??0;
 let selected=wantSelected?results.find(r=>r.id===wantSelected):undefined;
 // El enlace a una solicitud la muestra aunque quede fuera de la página o del rango elegido.
 if(wantSelected&&!selected){[selected]=await db.select(resultColumns).from(siteTramiteSubmissions).where(and(allResults,eq(siteTramiteSubmissions.id,wantSelected))).limit(1);}
 let item:SiteTramiteDTO;
 if(currentReadable)item=toTramiteDTO(row.item);
 else{
  const snapshot=latest?.[0];
  if(!snapshot)return null;
  item={id,slug:'',title:snapshot.tramiteTitle,areaSlug:snapshot.areaSlug,need:'',imageUrl:null,summary:'',who:'',how:'',requirements:'',notes:'',notificationEmail:null,formFields:snapshot.fieldsSnapshot,kind:row.item.kind,typeConfig:{documents:[],slots:[]},published:false,publishedAt:null,sortOrder:0,archivedAt:row.item.archivedAt?.toISOString()??null,deletedAt:row.item.deletedAt?.toISOString()??null,createdAt:snapshot.createdAt.toISOString()};
 }
 if(canEdit){
  if(bookings)item.bookingCounts=Object.fromEntries(bookings.map(c=>[c.slot,c.count]));
  if(kind==='inscripcion')item.registrationCount=totalCoversAll?total:(registrations?.[0]?.total??0);
 }else item.notificationEmail=null;
 // Cada fila referencia su formulario por índice: los que se repiten viajan una sola vez.
 const forms:SiteTramiteFormField[][]=[];
 const formIndex=new Map<string,number>();
 const serialize=(r:typeof results[number])=>{
  const key=JSON.stringify(r.fieldsSnapshot);
  let form=formIndex.get(key);
  if(form===undefined){form=forms.length;forms.push(r.fieldsSnapshot);formIndex.set(key,form);}
  return {id:r.id,areaSlug:r.areaSlug,tramiteTitle:r.tramiteTitle,createdAt:r.createdAt.toISOString(),form,answers:r.answers};
 };
 return {session,item,historicalOnly:!currentReadable,canEdit,total,results:results.map(serialize),selected:selected?serialize(selected):null,forms};
}
export async function workspaceExportRows(actor:TramiteReader,id:string,areaSlug?:string,filters:{start?:Date;end?:Date}={}){
 return getDb().select().from(siteTramiteSubmissions).where(and(tramiteResultsWhere(actor,id,areaSlug),dateWhere(filters))).orderBy(desc(siteTramiteSubmissions.createdAt),desc(siteTramiteSubmissions.id));
}
