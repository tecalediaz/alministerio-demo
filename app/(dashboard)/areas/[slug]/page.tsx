import {notFound,redirect} from 'next/navigation';
import {getSession} from '@/lib/auth/session';
import {canAccessArea} from '@/lib/auth/area-access';
import {loadAreaOptions} from '@/lib/areas/runtime';
import {paginaHref} from '@/lib/pagina-web';
export default async function AreaPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const session=await getSession();if(!session)redirect('/login');
 if(!canAccessArea(session,slug,await loadAreaOptions()))notFound();
 redirect(paginaHref('tramites',{kind:'area',slug}));
}
