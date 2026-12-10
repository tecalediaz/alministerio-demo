import {redirect} from 'next/navigation';
import {paginaHref} from '@/lib/pagina-web';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 redirect(paginaHref('preguntas-frecuentes',{kind:'area',slug}));
}
