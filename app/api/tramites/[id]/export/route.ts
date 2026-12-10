import {getSession} from '@/lib/auth/session';
import {canAccessArea,canViewTramites} from '@/lib/auth/area-access';
import {loadAreaOptions} from '@/lib/areas/runtime';
import {workspaceExportRows} from '@/lib/tramite-workspace-data';
import {exportSubmissionsCsv,isSubmissionId} from '@/lib/submission-tools';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const session=await getSession();if(!session)return Response.json({error:'Iniciá sesión.'},{status:401});
 const {id}=await params;const areaSlug=new URL(request.url).searchParams.get('area')??undefined;
 const areas=await loadAreaOptions();
 if(!canViewTramites(session,areas)||areaSlug&&!canAccessArea(session,areaSlug,areas))return Response.json({error:'Sin permiso.'},{status:403});
 if(!isSubmissionId(id))return Response.json({error:'Trámite inválido.'},{status:400});
 const rows=await workspaceExportRows(session,id,areaSlug);
 return new Response(exportSubmissionsCsv(rows),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="resultados-${id}.csv"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
