import {redirect} from 'next/navigation';
import {getSession} from '@/lib/auth/session';
import {loadAreaRecords} from '@/lib/areas/runtime';
import {sedeExitHref} from '@/lib/pagina-web';

export const dynamic='force-dynamic';

export default async function Page({params}:{params:Promise<{slug:string}>}){
 const session=await getSession();
 if(!session)redirect('/login');
 const {slug}=await params;
 redirect(sedeExitHref(session,slug,await loadAreaRecords()));
}
