import 'server-only';
import {and,desc,eq,sql} from 'drizzle-orm';
import {getDb} from '@/db';
import {siteTramites,siteTramiteSubmissions} from '@/db/schema';
import {getSession} from './auth/session';
import {canAccessArea,canManageAreaTramites} from './auth/area-access';
import {loadAreaOptions} from './areas/runtime';
import {canViewTramites,currentTramiteReadWhere,readableTramiteWhere,tramiteAreaReadWhere,tramiteResultsWhere,type TramiteReader} from './tramite-workspace-access';
import {toTramiteDTO} from './tramite-dto';
import {isSubmissionId} from './submission-tools';
import {tramiteKinds} from './tramite-types';
import type {SiteTramiteDTO,SiteTramiteListItem} from '@/app/actions/tramites';
export type TramiteWorkspaceListItem=SiteTramiteListItem&{canEdit:boolean;historicalOnly:boolean};
export async function requireTramiteReader(areaSlug?:string){
 const sessionPromise=getSession();
 const areasPromise=loadAreaOptions();
 const [session,areas]=await Promise.all([sessionPromise,areasPromise]);
 if(!session||!canViewTramites(session,areas)||areaSlug&&!canAccessArea(session,areaSlug,areas))throw Error('Sin acceso a los trámites de esta área.');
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
export async function listWorkspaceTramites(areaSlug?:string):Promise<TramiteWorkspaceListItem[]>{
 const session=await requireTramiteReader(areaSlug);
 const areas=await loadAreaOptions();
 const rows=await getDb().select({id:siteTramites.id,slug:siteTramites.slug,title:siteTramites.title,kind:siteTramites.kind,areaSlug:siteTramites.areaSlug,published:siteTramites.published,imageUrl:siteTramites.imageUrl,archivedAt:siteTramites.archivedAt,deletedAt:siteTramites.deletedAt,createdAt:siteTramites.createdAt,
 currentReadable:currentTramiteReadWhere(session,areaSlug)}).from(siteTramites).where(readableTramiteWhere(session,areaSlug)).orderBy(desc(siteTramites.updatedAt));
 const snapshots=await latestHistoricalSnapshots(session,rows.flatMap((row)=>row.currentReadable===true?[]:[row.id]),areaSlug);
 return rows.map(row=>{
  const current=row.currentReadable===true;
  if(!current){const snapshot=snapshots.get(row.id);if(!snapshot)throw Error('Tu acceso cambió. Recargá la lista.');return {...row,...snapshot,slug:'',published:false,imageUrl:null,areaSlug:snapshot.areaSlug,archivedAt:row.archivedAt?.toISOString()??null,deletedAt:row.deletedAt?.toISOString()??null,createdAt:row.createdAt.toISOString(),canEdit:false,historicalOnly:true};}
  return {...row,archivedAt:row.archivedAt?.toISOString()??null,deletedAt:row.deletedAt?.toISOString()??null,createdAt:row.createdAt.toISOString(),canEdit:tramiteKinds.some(kind=>kind===row.kind)&&!row.deletedAt&&!row.archivedAt&&canManageAreaTramites(session,row.areaSlug,areas),historicalOnly:false};
 });
}
export async function loadWorkspaceTramite(id:string,areaSlug?:string,page=1,selectedSubmission?:string){
 const session=await requireTramiteReader(areaSlug);if(!isSubmissionId(id))return null;
 const db=getDb();
 const [row]=await db.select({item:siteTramites,currentReadable:currentTramiteReadWhere(session,areaSlug)}).from(siteTramites).where(and(eq(siteTramites.id,id),readableTramiteWhere(session,areaSlug))).limit(1);
 if(!row)return null;
 const resultWhere=tramiteResultsWhere(session,id,areaSlug);
 const [results,counts]=await Promise.all([
  db.select().from(siteTramiteSubmissions).where(resultWhere).orderBy(desc(siteTramiteSubmissions.createdAt),desc(siteTramiteSubmissions.id)).limit(50).offset((page-1)*50),
  db.select({total:sql<number>`count(*)::int`}).from(siteTramiteSubmissions).where(resultWhere),
 ]);
 let selected=selectedSubmission&&isSubmissionId(selectedSubmission)?results.find(r=>r.id===selectedSubmission):undefined;
 if(selectedSubmission&&isSubmissionId(selectedSubmission)&&!selected){[selected]=await db.select().from(siteTramiteSubmissions).where(and(resultWhere,eq(siteTramiteSubmissions.id,selectedSubmission))).limit(1);}
 const currentReadable=row.currentReadable===true;
 let item:SiteTramiteDTO;
 if(currentReadable)item=toTramiteDTO(row.item);
 else{
  const [snapshot]=await db.select().from(siteTramiteSubmissions).where(resultWhere).orderBy(desc(siteTramiteSubmissions.createdAt)).limit(1);
  if(!snapshot)return null;
  item={id,slug:'',title:snapshot.tramiteTitle,areaSlug:snapshot.areaSlug,need:'',imageUrl:null,summary:'',who:'',how:'',requirements:'',notes:'',notificationEmail:null,formFields:snapshot.fieldsSnapshot,kind:row.item.kind,typeConfig:{documents:[],slots:[]},published:false,publishedAt:null,sortOrder:0,archivedAt:row.item.archivedAt?.toISOString()??null,deletedAt:row.item.deletedAt?.toISOString()??null,createdAt:snapshot.createdAt.toISOString()};
 }
 const canEdit=currentReadable&&tramiteKinds.some(kind=>kind===item.kind)&&!item.deletedAt&&!item.archivedAt&&canManageAreaTramites(session,item.areaSlug,await loadAreaOptions());
 if(canEdit){
   const {getTramiteForAdmin}=await import('@/app/actions/tramites');
   const editable=await getTramiteForAdmin(id);
   if(!editable)return null;
   item=editable;
 }else item.notificationEmail=null;
 const total=counts[0]?.total??0;
 const serialize=(r:typeof results[number])=>({id:r.id,areaSlug:r.areaSlug,tramiteTitle:r.tramiteTitle,createdAt:r.createdAt.toISOString(),fieldsSnapshot:r.fieldsSnapshot,answers:r.answers});
 return {session,item,historicalOnly:!currentReadable,canEdit,total,results:results.map(serialize),selected:selected?serialize(selected):null};
}
export async function workspaceExportRows(actor:TramiteReader,id:string,areaSlug?:string){
 return getDb().select().from(siteTramiteSubmissions).where(tramiteResultsWhere(actor,id,areaSlug)).orderBy(desc(siteTramiteSubmissions.createdAt),desc(siteTramiteSubmissions.id));
}
