import {notFound,redirect} from 'next/navigation';
import {getSession} from '@/lib/auth/session';
import {canAccessArea,canViewTramites} from '@/lib/auth/area-access';
import {loadWorkspaceTramite} from '@/lib/tramite-workspace-data';
import {TramiteWorkspace} from '@/components/tramites/tramite-workspace';
import {manageableTramiteAreas} from '@/lib/tramite-management';
import {parseSubmissionFilters,isSubmissionId} from '@/lib/submission-tools';
import {r2Configured} from '@/lib/r2';
import {loadAreaOptions,loadAreaRecords} from '@/lib/areas/runtime';
import {paginaReturnHref,parsePaginaScope} from '@/lib/pagina-web';
export const dynamic='force-dynamic';
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{area?:string;pagina?:string;solicitud?:string;editar?:string}>}){
 const {id}=await params;const search=await searchParams;const session=await getSession();if(!session)redirect(`/login?next=${encodeURIComponent(`/tramites/${id}`)}`);
 const areas=await loadAreaOptions();
 const scope=parsePaginaScope(search.area,areas);
 if(!canViewTramites(session,areas)||(search.area&&!scope)||(scope?.kind==='area'&&!canAccessArea(session,scope.slug,areas))||!isSubmissionId(id))notFound();
 const {page}=parseSubmissionFilters({pagina:search.pagina});
 const data=await loadWorkspaceTramite(id,scope?.kind==='area'?scope.slug:undefined,page,search.solicitud);if(!data)notFound();
 const backHref=paginaReturnHref(session,'tramites',search.area,areas,data.item.areaSlug);
 return <TramiteWorkspace item={data.item} canEdit={data.canEdit} historicalOnly={data.historicalOnly} results={data.results} selected={data.selected} total={data.total} page={page} areaSlug={search.area} backHref={backHref} areaOptions={data.canEdit?manageableTramiteAreas(session,await loadAreaRecords()):[]} storageReady={data.canEdit&&r2Configured()} showArea={session.roleSlug==='admin'||session.roleSlug==='redes_sistemas'} initialEditing={data.canEdit&&search.editar==='1'}/>;
}
