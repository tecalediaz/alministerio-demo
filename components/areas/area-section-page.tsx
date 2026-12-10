import {notFound,redirect} from 'next/navigation';
import {getSession} from '@/lib/auth/session';
import {canManageAreaContent} from '@/lib/auth/area-access';
import {loadAreaRecords} from '@/lib/areas/runtime';
import {sedeExitHref} from '@/lib/pagina-web';
import {AreaPageHeader} from './area-page-header';
import {AreaContentForm} from './area-content-form';
import {GestionesAdminClient} from '@/components/gestiones/gestiones-admin-client';
import {loadAreaContentForEditor} from '@/app/actions/area-content';
import {listGestionesForAdmin} from '@/app/actions/gestiones';
import {r2Configured} from '@/lib/r2';
import type {AreaSection} from '@/lib/area-workspace';
export async function AreaSectionPage({slug,section}:{slug:string;section:Exclude<AreaSection,'tramites'>}){
 const session=await getSession();if(!session)redirect('/login');
 const records=await loadAreaRecords();
 if(section==='sede')redirect(sedeExitHref(session,slug,records));
 const area=records.find((item)=>item.slug===slug);
 if(!area||!canManageAreaContent(session,slug,records))notFound();
 let content;
 try{content=section==='destacados'?<GestionesAdminClient items={await listGestionesForAdmin(slug)} storageReady={r2Configured()} fixedAreaSlug={slug} destinations={[{value:slug,label:area.name}]}/>:<AreaContentForm section="faqs" initial={await loadAreaContentForEditor(slug,'faqs')}/>;}
 catch(e){console.error('Area section load',e);content=<p role="alert" className="text-[var(--destructive)]">No pudimos cargar esta sección. Intentá nuevamente.</p>;}
 const titles={destacados:'Destacados','preguntas-frecuentes':'Preguntas frecuentes',sede:'Sede'};
 return <div className="space-y-6 pb-12"><AreaPageHeader title={titles[section]} slug={slug} section={section}/>{content}</div>;
}
