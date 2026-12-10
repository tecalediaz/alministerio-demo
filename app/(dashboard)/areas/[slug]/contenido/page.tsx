import {redirect} from 'next/navigation';
import {paginaHref} from '@/lib/pagina-web';
export default async function ContentPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 redirect(paginaHref('preguntas-frecuentes',{kind:'area',slug}));
}
