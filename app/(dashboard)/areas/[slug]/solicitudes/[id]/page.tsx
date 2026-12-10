import {notFound,redirect} from 'next/navigation';
import {getAreaSubmission} from '@/lib/area-submissions';
import {getSession} from '@/lib/auth/session';
import {canAccessArea} from '@/lib/auth/area-access';
import {loadAreaOptions} from '@/lib/areas/runtime';
export default async function Page({params}:{params:Promise<{slug:string;id:string}>}){
 const {slug,id}=await params;const session=await getSession();if(!session)redirect(`/login?next=${encodeURIComponent(`/areas/${slug}/solicitudes/${id}`)}`);if(slug==='general'||!canAccessArea(session,slug,await loadAreaOptions()))notFound();
 const row=await getAreaSubmission(slug,id);if(!row)notFound();redirect(`/tramites/${row.tramiteId}?area=${encodeURIComponent(slug)}&solicitud=${encodeURIComponent(row.id)}#solicitud-${row.id}`);
}
