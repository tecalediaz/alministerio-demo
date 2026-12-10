"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notifyPublicSite } from "@/lib/public-site-revalidate";
import { getDb } from "@/db";
import { siteAreaContent } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { canManageAreaContent,canManageAreaSede } from "@/lib/auth/area-access";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { emptyAreaContent, parseAreaContentForm,parseAreaProfilePatch, type AreaContent, type AreaContentState } from "@/lib/area-content";
import { persistAreaContent,persistAreaSection } from "@/lib/area-content-store";
import { paginaWebOpenTo } from "@/lib/pagina-web";

/** Página Web (sede y preguntas frecuentes) es solo para Administración, también en el servidor. */
function opensPaginaWeb(session:{roleSlug:string}|null):boolean{return Boolean(session&&paginaWebOpenTo(session.roleSlug));}

export async function loadAreaContentForEditor(areaSlug:string,section:"sede"|"faqs"="faqs"):Promise<AreaContent>{
  const session=await getSession();
  const areas=await loadAreaOptions();
  if(!opensPaginaWeb(session)||!(section==="sede"?canManageAreaSede(session,areaSlug,areas):canManageAreaContent(session,areaSlug,areas)))throw new Error("No tenés permiso para editar el contenido de esta área.");
  const [row]=await getDb().select().from(siteAreaContent).where(eq(siteAreaContent.areaSlug,areaSlug)).limit(1);
  if(!row)return emptyAreaContent(areaSlug);
  return {areaSlug:row.areaSlug,address:section==="sede"?row.address:"",city:section==="sede"?row.city:"",hours:section==="sede"?row.hours:"",latitude:section==="sede"?row.latitude:null,longitude:section==="sede"?row.longitude:null,faqs:section==="faqs"?row.faqs:[],revision:row.revision};
}
export async function saveAreaContentAction(_previous:AreaContentState,data:FormData):Promise<AreaContentState>{
  const session=await getSession();const areaSlug=String(data.get("areaSlug")??"");
  if(!session||!opensPaginaWeb(session)||!canManageAreaSede(session,areaSlug,await loadAreaOptions()))return {ok:false,error:"No tenés permiso para editar el contenido de esta área."};
  const parsed=parseAreaContentForm(data);if(!parsed.ok)return {ok:false,error:parsed.error,errors:parsed.errors};
  try{
    const result=await persistAreaContent(session,parsed.content,parsed.expectedRevision);
    if(result.status==="forbidden")return {ok:false,error:"Tu permiso cambió. Volvé a iniciar sesión antes de editar."};
    if(result.status==="conflict")return {ok:false,error:"Otra persona modificó este contenido. Conservamos tus cambios; recargá para revisar la versión actual."};
    revalidatePath(`/areas/${areaSlug}/contenido`);revalidatePath('/pagina/preguntas-frecuentes');revalidatePath('/pagina/sede');notifyPublicSite();return {ok:true,revision:result.revision};
  }catch(error){
    console.error("Area content save failed",error);
    const code=error&&typeof error==="object"&&"code" in error?error.code:undefined;
    return {ok:false,error:code==="42P01"||code==="42703"?"Falta activar la configuración de contenido por área en la base de datos.":"No pudimos guardar los cambios. Tus datos siguen en el formulario."};
  }
}

async function saveSection(section:'sede'|'faqs',data:FormData):Promise<AreaContentState>{
 const session=await getSession();const parsed=parseAreaProfilePatch(data,section);
 if(!parsed.ok)return {ok:false,error:parsed.error,errors:parsed.errors};
 const areas=await loadAreaOptions();
 if(!session||!opensPaginaWeb(session)||!(section==="sede"?canManageAreaSede(session,parsed.areaSlug,areas):canManageAreaContent(session,parsed.areaSlug,areas)))return {ok:false,error:'No tenés permiso para editar esta área.'};
 try{
 const result=await persistAreaSection(session,parsed.areaSlug,parsed.expectedRevision,parsed.patch);
 if(result.status==='forbidden')return {ok:false,error:'Tu permiso cambió. Volvé a iniciar sesión. Tus datos siguen en el formulario.'};
 if(result.status==='conflict')return {ok:false,error:'Otra persona modificó el contenido. Conservamos tus cambios; recargá para revisar la versión actual antes de reintentarlo.'};
 revalidatePath('/sedes');
 revalidatePath('/pagina/sede');
 revalidatePath('/pagina/preguntas-frecuentes');
 for(const route of ['sede','preguntas-frecuentes','contenido'])revalidatePath(`/areas/${parsed.areaSlug}/${route}`);
 notifyPublicSite();
 return {ok:true,revision:result.revision};
 }catch(e){console.error('Area section save',e);return {ok:false,error:'No pudimos guardar los cambios. Tus datos siguen en el formulario.'};}
}
export async function saveAreaSedeAction(_previous:AreaContentState,data:FormData){return saveSection('sede',data)}
export async function saveAreaFaqsAction(_previous:AreaContentState,data:FormData){return saveSection('faqs',data)}
