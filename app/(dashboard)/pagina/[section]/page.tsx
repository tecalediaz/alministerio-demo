import {notFound,redirect,unstable_rethrow} from 'next/navigation';
import {getSession} from '@/lib/auth/session';
import {canManageAreaContent} from '@/lib/auth/area-access';
import {loadAreaRecords} from '@/lib/areas/runtime';
import {canDeletePrograma} from '@/lib/auth/roles';
import {manageableTramiteAreas} from '@/lib/tramite-management';
import {listWorkspaceTramites} from '@/lib/tramite-workspace-data';
import {listGestionesForAdmin} from '@/app/actions/gestiones';
import {loadAreaContentForEditor} from '@/app/actions/area-content';
import {listProgramasForAdmin} from '@/app/actions/acreditacion';
import {r2Configured} from '@/lib/r2';
import {btnPrimary} from '@/lib/ui/styles';
import {PendingLink} from '@/components/pending-link';
import {PaginaWebHeader} from '@/components/pagina-web/pagina-web-header';
import {TramitesAdminList} from '@/components/tramites/tramites-admin-list';
import {GestionesAdminClient} from '@/components/gestiones/gestiones-admin-client';
import {AreaContentForm} from '@/components/areas/area-content-form';
import {ProgramasList} from '@/components/acreditacion/programas-list';
import {
  PAGINA_SECTION_LABEL,
  paginaGestionDestinations,
  paginaHref,
  paginaScopeOptions,
  parsePaginaSection,
  resolvePaginaLocation,
  scopeParam,
  sedeExitHref,
  type PaginaSection,
} from '@/lib/pagina-web';

export const dynamic='force-dynamic';

export default async function PaginaWebPage({
 params,
 searchParams,
}:{
 params:Promise<{section:string}>;
 searchParams:Promise<{area?:string}>;
}){
 const sessionPromise=getSession();
 const recordsPromise=loadAreaRecords();
 const [{section:sectionRaw},{area},session]=await Promise.all([params,searchParams,sessionPromise]);
 if(!session)redirect('/login');
 if(parsePaginaSection(sectionRaw)==='sede')redirect(sedeExitHref(session,area,await recordsPromise));
 const areas=(await recordsPromise).map(({slug,name})=>({slug,name}));
 const location=resolvePaginaLocation(session,sectionRaw,area,areas);
 if(!location)notFound();
 const canonical=paginaHref(location.section,location.scope);
 const current=`/pagina/${sectionRaw}${area?`?area=${encodeURIComponent(area)}`:''}`;
 if(canonical!==current)redirect(canonical);

 const options=paginaScopeOptions(session,areas);
 const showSelector=location.section!=='programas';
 const scope=scopeParam(location.scope);
 const title=PAGINA_SECTION_LABEL[location.section];

 let actions;
 let content;
 try{
  if(location.section==='tramites'){
   const slug=location.scope.kind==='area'?location.scope.slug:undefined;
   const records=await loadAreaRecords();
   const canCreate=location.scope.kind==='area'?canManageAreaContent(session,location.scope.slug,areas):manageableTramiteAreas(session,records).length>0;
   const nuevoHref=canCreate?(location.scope.kind==='area'?`/tramites/nuevo?area=${encodeURIComponent(location.scope.slug)}`:'/tramites/nuevo'):undefined;
   const items=await listWorkspaceTramites(slug);
   content=<>
    {location.scope.kind==='area'&&!canManageAreaContent(session,location.scope.slug,areas)?<p className="text-sm text-[var(--muted)]">Tenés acceso de consulta en esta área. Para crear o editar, elegí un área con permiso de gestionar contenido.</p>:null}
    <TramitesAdminList items={items} isAdmin={session.roleSlug==='admin'} areaSlug={scope} createHref={nuevoHref}/>
   </>;
  }else if(location.section==='destacados'){
   const destinations=paginaGestionDestinations(session,areas);
   const items=location.scope.kind==='inicio'
    ? await listGestionesForAdmin(null)
    : location.scope.kind==='area'
     ? await listGestionesForAdmin(location.scope.slug)
     : await listGestionesForAdmin();
   const fixedAreaSlug=location.scope.kind==='inicio'?'':location.scope.kind==='area'?location.scope.slug:undefined;
   content=<GestionesAdminClient items={items} storageReady={r2Configured()} destinations={destinations} fixedAreaSlug={fixedAreaSlug}/>;
  }else if(location.section==='preguntas-frecuentes'&&location.scope.kind==='area'){
   content=<AreaContentForm section="faqs" initial={await loadAreaContentForEditor(location.scope.slug,'faqs')}/>;
  }else if(location.section==='programas'){
   actions=<PendingLink variant="primary" href={`/acreditacion/nuevo?area=${encodeURIComponent(scope)}`} className={btnPrimary}>Crear programa</PendingLink>;
   content=<ProgramasList programas={await listProgramasForAdmin()} canDelete={canDeletePrograma(session)} scopeParam={scope}/>;
  }else notFound();
 }catch(error){
  // notFound()/redirect() se comunican con errores: hay que dejarlos pasar.
  unstable_rethrow(error);
  console.error('Pagina web load',error instanceof Error?error.message:error);
  content=<p role="alert" className="banner banner-danger">No pudimos cargar esta sección. Intentá nuevamente.</p>;
 }

 return <div className={`${location.section==='destacados'?'mx-auto max-w-5xl':''} space-y-6 pb-12`}>
  <PaginaWebHeader title={title} section={location.section as PaginaSection} scopeParam={scope} scopeOptions={options} showSelector={showSelector} actions={actions}/>
  {content}
 </div>;
}
