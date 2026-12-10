import {notFound,redirect} from 'next/navigation';
import {getSession} from '@/lib/auth/session';
import {canAccessArea} from '@/lib/auth/area-access';
import {loadAreaOptions} from '@/lib/areas/runtime';
import {isSubmissionId,parseSubmissionFilters} from '@/lib/submission-tools';
export default async function Page({params,searchParams}:{params:Promise<{slug:string;id:string}>;searchParams:Promise<{pagina?:string}>}){
 const {slug,id}=await params;const session=await getSession();if(!session)redirect('/login');if(slug==='general'||!canAccessArea(session,slug,await loadAreaOptions())||!isSubmissionId(id))notFound();
 const {page}=parseSubmissionFilters(await searchParams);redirect(`/tramites/${id}?area=${encodeURIComponent(slug)}&pagina=${page}#resultados`);
}
