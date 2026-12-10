import {notFound,redirect} from 'next/navigation';
import {getSession} from '@/lib/auth/session';
import {canAccessArea} from '@/lib/auth/area-access';
import {loadAreaOptions} from '@/lib/areas/runtime';
import {paginaHref} from '@/lib/pagina-web';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const session=await getSession();if(!session)redirect('/login');
 const areas=await loadAreaOptions();
 if(!areas.some((area)=>area.slug===slug)||slug==='general'||!canAccessArea(session,slug,areas))notFound();
 redirect(paginaHref('tramites',{kind:'area',slug}));
}
