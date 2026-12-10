import {redirect} from 'next/navigation';
import {getSession} from '@/lib/auth/session';
import {loadAreaRecords} from '@/lib/areas/runtime';
import {sedeExitHref} from '@/lib/pagina-web';

export const dynamic='force-dynamic';

export default async function SedesPage({searchParams}:{searchParams:Promise<{area?:string}>}){
 const session=await getSession();
 if(!session)redirect('/login');
 const {area}=await searchParams;
 redirect(sedeExitHref(session,area,await loadAreaRecords()));
}
