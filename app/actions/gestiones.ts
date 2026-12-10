"use server";

import { eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notifyPublicSite } from "@/lib/public-site-revalidate";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { z } from "zod";
import { getDb } from "@/db";
import { siteGestiones } from "@/db/schema";
import { gestionAdminOrder } from "@/lib/gestiones-order";
import { canAccessGestiones } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import {
  GESTION_IMAGE_MAX_BYTES,
  GESTION_IMAGE_MAX_EDGE,
  GESTION_SUMMARY_MAX,
  GESTION_TITLE_MAX,
  isAllowedGestionImageType,
  siteGestionImagePublicUrl,
  siteGestionR2Key,
  resolveGestionImageKey,
} from "@/lib/gestiones";
import { deleteObjectR2, putObjectR2, r2Configured } from "@/lib/r2";

export type SiteGestionDTO = {
  id: string;
  title: string;
  summary: string;
  imageUrl: string;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  areaSlug: string | null; imageAlt: string; href: string | null; sortOrder: number;
};

export type GestionActionState = { error?: string; ok?: boolean };

const textSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "El título necesita al menos 3 caracteres")
    .max(GESTION_TITLE_MAX, `Máximo ${GESTION_TITLE_MAX} caracteres`),
  summary: z
    .string()
    .trim()
    .min(3, "La descripción necesita al menos 3 caracteres")
    .max(GESTION_SUMMARY_MAX, `La descripción puede tener hasta ${GESTION_SUMMARY_MAX} caracteres.`),
});


import { effectiveAreaSlug } from "@/lib/auth/area-access";
import { canManageGestionScope, canChangeGestionScope } from "@/lib/gestiones-access";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { runGestionImageWrite } from "@/lib/gestiones-image-write";
import { buildGestionMutationQuery, buildGestionOrderQuery, executeGestionQuery } from "@/lib/gestiones-store";
import { paginaWebOpenTo } from "@/lib/pagina-web";
async function originForImageUrl(): Promise<string | undefined> {
  const env = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_PUBLIC_URL ||
    ""
  ).trim();
  if (env) return env.replace(/\/$/, "");
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) {
    return production.startsWith("http")
      ? production.replace(/\/$/, "")
      : `https://${production}`;
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  if (!host) return undefined;
  const proto =
    h.get("x-forwarded-proto") ||
    (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function readImageFromForm(
  formData: FormData,
  field: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const value = formData.get(field);
  if (!value || typeof value === "string") return null;
  const blob = value as Blob;
  if (!blob.size) return null;
  const mimeType = blob.type || "application/octet-stream";
  const buffer = Buffer.from(await blob.arrayBuffer());
  return { buffer, mimeType };
}

async function prepareGestionImage(
  input: Buffer,
  mimeType: string,
): Promise<{ buffer: Buffer; mimeType: string }> {
  if (!isAllowedGestionImageType(mimeType)) {
    throw new Error("Usá JPG, PNG o WebP.");
  }
  if (input.byteLength > GESTION_IMAGE_MAX_BYTES) {
    throw new Error("La imagen no puede superar 20 MB.");
  }

  try {
    const pipeline = sharp(input, { failOn: "none" }).rotate();
    const meta = await pipeline.metadata();
    if (!meta.width || !meta.height) {
      throw new Error("La imagen no es válida.");
    }
    const resized =
      meta.width > GESTION_IMAGE_MAX_EDGE || meta.height > GESTION_IMAGE_MAX_EDGE
        ? pipeline.resize({
            width: GESTION_IMAGE_MAX_EDGE,
            height: GESTION_IMAGE_MAX_EDGE,
            fit: "inside",
            withoutEnlargement: true,
          })
        : pipeline;
    const buffer = await resized.webp({ quality: 82 }).toBuffer();
    return { buffer, mimeType: "image/webp" };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Usá")) throw error;
    if (error instanceof Error && error.message.startsWith("La imagen")) {
      throw error;
    }
    throw new Error("La imagen no es válida.");
  }
}

/** Página Web es solo para Administración, también en el servidor. */
async function sessionForWrites(){ const session=await getSession(); return session&&paginaWebOpenTo(session.roleSlug)?session:null; }
function readContent(data:FormData){
  const parsed=textSchema.safeParse({title:data.get("title"),summary:data.get("summary")});
  if(!parsed.success)throw new Error(parsed.error.issues[0]?.message??"Revisá el contenido.");
  const raw=String(data.get("areaSlug")??"");const areaSlug=raw||null;
  if(areaSlug!==null&&effectiveAreaSlug(areaSlug)!==areaSlug)throw new Error("Elegí un área válida.");
  return {...parsed.data,areaSlug,href:null,imageAlt:parsed.data.title};
}
async function editableItem(session:Awaited<ReturnType<typeof getSession>>,id:string){
  if(!session||!z.string().uuid().safeParse(id).success)return null;
  const [row]=await getDb().select().from(siteGestiones).where(eq(siteGestiones.id,id)).limit(1);
  return row&&canManageGestionScope(session,row.areaSlug,await loadAreaOptions())?row:null;
}
function refreshGestiones(...scopes:(string|null)[]){
  revalidatePath("/gestiones");revalidatePath("/pagina/destacados");for(const scope of new Set(scopes))if(scope)revalidatePath(`/areas/${scope}/contenido`);
  notifyPublicSite();
}
const denied=():GestionActionState=>({ok:false,error:"No se encontró la publicación o no tenés permiso para modificarla."});
async function cleanGestionImage(key:string|null){
  if(!key)return;try{await deleteObjectR2(key)}catch(error){console.error("Gestion image cleanup failed",error)}
}
export async function listGestionesForAdmin(areaSlug?:string|null):Promise<SiteGestionDTO[]>{
  const session=await getSession();if(!session)redirect("/login");
  if(!paginaWebOpenTo(session.roleSlug))throw new Error("No tenés permiso para consultar estos destacados.");
  if(areaSlug===undefined?!canAccessGestiones(session):!canManageGestionScope(session,areaSlug,await loadAreaOptions()))throw new Error("No tenés permiso para consultar estos destacados.");
  const rows=await getDb().select().from(siteGestiones)
    .where(areaSlug===undefined?undefined:areaSlug===null?isNull(siteGestiones.areaSlug):eq(siteGestiones.areaSlug,areaSlug))
    .orderBy(...gestionAdminOrder());
  return rows.map(row=>({id:row.id,title:row.title,summary:row.summary??"",imageUrl:row.imageUrl,imageAlt:row.imageAlt,href:row.href,areaSlug:row.areaSlug,sortOrder:row.sortOrder,published:row.published,publishedAt:row.publishedAt?.toISOString()??null,createdAt:row.createdAt.toISOString()}));
}
export async function createGestionAction(_prev:GestionActionState,data:FormData):Promise<GestionActionState>{
  const session=await sessionForWrites();if(!session)return denied();
  let content:ReturnType<typeof readContent>;
  try{content=readContent(data)}catch(error){return {ok:false,error:error instanceof Error?error.message:"Revisá los campos."}};
  if(!canManageGestionScope(session,content.areaSlug,await loadAreaOptions()))return denied();
  // "Guardar como borrador" manda published=0; el botón principal publica.
  const published=String(data.get("published")??"1")!=="0";
  if(!r2Configured())return {ok:false,error:"Falta configurar el almacenamiento de imágenes (R2)."};
  const image=await readImageFromForm(data,"image");if(!image)return {ok:false,error:"Subí una imagen."};
  let prepared:{buffer:Buffer;mimeType:string};
  try{prepared=await prepareGestionImage(image.buffer,image.mimeType)}catch(error){return {ok:false,error:error instanceof Error?error.message:"La imagen no es válida."}};
  const id=crypto.randomUUID();const key=siteGestionR2Key(id,crypto.randomUUID());
  const imageUrl=siteGestionImagePublicUrl(id,Date.now(),await originForImageUrl(),key);
  try{
    const saved=await runGestionImageWrite({previousKey:null,nextKey:key,
      upload:()=>putObjectR2(key,prepared.buffer,prepared.mimeType),
      persist:async()=> (await executeGestionQuery(buildGestionMutationQuery(session,{op:"create",id,content:{...content,imageKey:key,imageUrl},published}))).length===1,
      remove:deleteObjectR2,report:error=>console.error("Gestion storage cleanup failed",error)});
    if(!saved)return {ok:false,error:published?"Tu permiso cambió. No se publicó el destacado; tus datos siguen en el formulario.":"Tu permiso cambió. No se guardó el borrador; tus datos siguen en el formulario."};
    refreshGestiones(content.areaSlug);return {ok:true};
  }catch(error){console.error("Gestion creation failed",error);return {ok:false,error:"No pudimos subir o guardar el destacado. Tus datos y archivo siguen en el formulario."}};
}
export async function updateGestionAction(_prev:GestionActionState,data:FormData):Promise<GestionActionState>{
  const session=await sessionForWrites();const id=String(data.get("id")??"");
  const existing=await editableItem(session,id);if(!session||!existing)return denied();
  let content:ReturnType<typeof readContent>;
  try{content=readContent(data)}catch(error){return {ok:false,error:error instanceof Error?error.message:"Revisá los campos."}};
  if(!canChangeGestionScope(session,existing.areaSlug,content.areaSlug,await loadAreaOptions()))return denied();
  const image=await readImageFromForm(data,"image");
  try{
    let saved:boolean;
    if(image){
      if(!r2Configured())return {ok:false,error:"Falta configurar el almacenamiento de imágenes (R2)."};
      let prepared:{buffer:Buffer;mimeType:string};
      try{prepared=await prepareGestionImage(image.buffer,image.mimeType)}catch(error){return {ok:false,error:error instanceof Error?error.message:"La imagen no es válida."}};
      const key=siteGestionR2Key(id,crypto.randomUUID());
      const imageUrl=siteGestionImagePublicUrl(id,Date.now(),await originForImageUrl(),key);
      saved=await runGestionImageWrite({previousKey:resolveGestionImageKey(id,existing.imageKey),nextKey:key,
        upload:()=>putObjectR2(key,prepared.buffer,prepared.mimeType),
        persist:async()=> (await executeGestionQuery(buildGestionMutationQuery(session,{op:"update",id,content:{...content,imageKey:key,imageUrl},previousImageKey:existing.imageKey}))).length===1,
        remove:deleteObjectR2,report:error=>console.error("Gestion storage cleanup failed",error)});
    }else saved=(await executeGestionQuery(buildGestionMutationQuery(session,{op:"update",id,content}))).length===1;
    if(!saved)return {ok:false,error:"La publicación o tus permisos cambiaron. Conservamos tus datos; recargá para revisar la versión actual."};
    refreshGestiones(existing.areaSlug,content.areaSlug);return {ok:true};
  }catch(error){console.error("Gestion update failed",error);return {ok:false,error:"No pudimos guardar el destacado. Tus datos y archivo siguen en el formulario."}};
}
export async function deleteGestionAction(id:string):Promise<GestionActionState>{
  const session=await sessionForWrites();const existing=await editableItem(session,id);if(!session||!existing)return denied();
  try{
    const rows=await executeGestionQuery(buildGestionMutationQuery(session,{op:"delete",id}));if(!rows.length)return denied();
    const key=typeof rows[0].image_key==="string"?rows[0].image_key:null;
    await cleanGestionImage(resolveGestionImageKey(id,key));refreshGestiones(existing.areaSlug);return {ok:true};
  }catch(error){console.error("Gestion deletion failed",error);return {ok:false,error:"No pudimos eliminar el destacado. Intentá nuevamente."}};
}
export async function setGestionPublishedAction(id:string,published:boolean):Promise<GestionActionState>{
  const session=await sessionForWrites();if(typeof published!=="boolean")return denied();
  const existing=await editableItem(session,id);if(!session||!existing)return denied();
  try{
    if(!(await executeGestionQuery(buildGestionMutationQuery(session,{op:"publish",id,published}))).length)return denied();
    refreshGestiones(existing.areaSlug);return {ok:true};
  }catch(error){console.error("Gestion visibility failed",error);return {ok:false,error:"No pudimos cambiar la visibilidad. Intentá nuevamente."}};
}
export async function setGestionOrderAction(id:string,direction:"up"|"down"):Promise<GestionActionState>{
  const session=await sessionForWrites();if(!["up","down"].includes(direction))return denied();
  const existing=await editableItem(session,id);if(!session||!existing)return denied();
  try{
    if(!(await executeGestionQuery(buildGestionOrderQuery(session,id,direction,existing.areaSlug))).length)return denied();
    refreshGestiones(existing.areaSlug);return {ok:true};
  }catch(error){console.error("Gestion order failed",error);return {ok:false,error:"No pudimos cambiar el orden. Intentá nuevamente."}};
}
