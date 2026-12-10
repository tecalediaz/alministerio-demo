import {getSession} from '@/lib/auth/session';
import {canAccessArea,canViewTramites} from '@/lib/auth/area-access';
import {loadAreaOptions} from '@/lib/areas/runtime';
import {paginaWebOpenTo} from '@/lib/pagina-web';
import {workspaceExportRows} from '@/lib/tramite-workspace-data';
import {exportSubmissionsCsv,isSubmissionId,parseSubmissionFilters} from '@/lib/submission-tools';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const session=await getSession();if(!session)return Response.json({error:'Iniciá sesión.'},{status:401});
 const {id}=await params;const query=new URL(request.url).searchParams;const areaSlug=query.get('area')??undefined;
 const areas=await loadAreaOptions();
 // Página Web es solo para Administración. Las áreas descargan desde /api/areas/[slug]/export.
 if(!paginaWebOpenTo(session.roleSlug)||!canViewTramites(session,areas)||areaSlug&&!canAccessArea(session,areaSlug,areas))return Response.json({error:'Sin permiso.'},{status:403});
 if(!isSubmissionId(id))return Response.json({error:'Trámite inválido.'},{status:400});
 let range;
 try{range=parseSubmissionFilters({desde:query.get('desde')||undefined,hasta:query.get('hasta')||undefined});}catch{return Response.json({error:'Fechas inválidas.'},{status:400});}
 const rows=await workspaceExportRows(session,id,areaSlug,{start:range.start,end:range.end});
 return new Response(exportSubmissionsCsv(rows),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="resultados-${id}.csv"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
