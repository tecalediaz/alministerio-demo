import { z } from "zod";
import { parseCoordinate } from "./area-map";
import { validateStoredSedeHours } from "./sede-hours";
import { effectiveAreaSlug } from "./auth/area-access";

export type AreaFaq = { id: string; question: string; answer: string; published: boolean };
export type AreaContentInput = { areaSlug: string; address: string; city: string; hours: string; latitude: number | null; longitude: number | null; faqs: AreaFaq[] };
export type AreaContent = AreaContentInput & { revision: number };
export type AreaContentState = { ok?: boolean; error?: string; errors?: Record<string,string>; revision?: number };
export type AreaContentParseResult = { ok:true;content:AreaContentInput;expectedRevision:number } | {ok:false;error:string;errors:Record<string,string>};

export const areaFaqSchema = z.object({
  id: z.string().uuid("Pregunta inválida."), question:z.string().trim().min(1,"Escribí la pregunta.").max(200,"La pregunta admite hasta 200 caracteres."),
  answer:z.string().trim().min(1,"Escribí la respuesta.").max(4000,"La respuesta admite hasta 4.000 caracteres."), published:z.boolean(),
});
const coordinate = (min:number,max:number) => z.number().finite().min(min).max(max).nullable();
const schema = z.object({
  areaSlug:z.string().refine(s=>effectiveAreaSlug(s)===s,"Área inválida."),
  address:z.string().trim().max(300,"La dirección admite hasta 300 caracteres."),
  city:z.string().trim().max(150,"La localidad admite hasta 150 caracteres."),
  hours:z.string().trim().max(1000,"El horario admite hasta 1.000 caracteres."),
  latitude:coordinate(-90,90),longitude:coordinate(-180,180),
  faqs:z.array(areaFaqSchema).max(30,"Podés agregar hasta 30 preguntas."),
  revision:z.number().int().nonnegative().refine(Number.isSafeInteger,"La versión del formulario no es válida."),
}).superRefine((input,ctx)=>{
  if((input.latitude===null)!==(input.longitude===null)) ctx.addIssue({code:"custom",path:["latitude"],message:"Completá latitud y longitud, o dejá ambas vacías."});
  if(input.latitude!==null && input.longitude!==null && !input.address) ctx.addIssue({code:"custom",path:["address"],message:"Ingresá la dirección de esta ubicación."});
  const hoursError=validateStoredSedeHours(input.hours);
  if(hoursError) ctx.addIssue({code:"custom",path:["hours"],message:hoursError});
  const ids=new Set<string>(); input.faqs.forEach((item,index)=>{if(ids.has(item.id)) ctx.addIssue({code:"custom",path:["faqs",index,"question"],message:"Hay una pregunta repetida."});ids.add(item.id);});
});
export function emptyAreaContent(areaSlug:string):AreaContent {return {areaSlug,address:"",city:"",hours:"",latitude:null,longitude:null,faqs:[],revision:0};}
export function parseAreaContentForm(data:FormData):AreaContentParseResult {
  const text=(key:string)=>String(data.get(key)??"");
  const coord=(key:"latitude"|"longitude",min:number,max:number)=>{
    const raw=text(key).trim();
    if(!raw) return null;
    const value=parseCoordinate(raw);
    if(value===null||value<min||value>max) return Number.NaN;
    return value;
  };
  let faqs:unknown;
  try{faqs=JSON.parse(text("faqs"));}catch{return {ok:false,error:"Revisá las preguntas frecuentes.",errors:{faqs:"No pudimos leer las preguntas."}};}
  const revision=text("revision");
  const latitude=coord("latitude",-90,90);
  const longitude=coord("longitude",-180,180);
  const coordinateErrors:Record<string,string>={};
  if(Number.isNaN(latitude)) coordinateErrors.latitude="La latitud tiene que estar entre -90 y 90. Podés usar decimal o grados, por ejemplo 29°25'58.9\"S.";
  if(Number.isNaN(longitude)) coordinateErrors.longitude="La longitud tiene que estar entre -180 y 180. Podés usar decimal o grados, por ejemplo 66°51'35.7\"W.";
  if(Object.keys(coordinateErrors).length) return {ok:false,error:"Revisá los campos indicados. Tus datos siguen en el formulario.",errors:coordinateErrors};
  const parsed=schema.safeParse({areaSlug:text("areaSlug"),address:text("address"),city:text("city"),hours:text("hours"),latitude,longitude,faqs,revision:/^\d+$/.test(revision)?Number(revision):NaN});
  if(!parsed.success){const errors:Record<string,string>={};for(const issue of parsed.error.issues){const key=issue.path.join("."); errors[key]??=issue.message;}
    return {ok:false,error:"Revisá los campos indicados. Tus datos siguen en el formulario.",errors};}
  const {revision:expectedRevision,...content}=parsed.data;return {ok:true,content,expectedRevision};
}

export type AreaProfilePatch=
 {section:'sede';data:Pick<AreaContent,'address'|'city'|'hours'|'latitude'|'longitude'>}|
 {section:'faqs';data:Pick<AreaContent,'faqs'>};
export function parseAreaProfilePatch(data:FormData,section:'sede'|'faqs'):
 {ok:true;areaSlug:string;expectedRevision:number;patch:AreaProfilePatch}|{ok:false;error:string;errors?:Record<string,string>}{
 const selected=new FormData();
 for(const key of ['areaSlug','revision',...(section==='sede'?['address','city','hours','latitude','longitude']:['faqs'])])selected.set(key,String(data.get(key)??''));
 if(section==='sede')selected.set('faqs','[]');
 const parsed=parseAreaContentForm(selected);if(!parsed.ok)return parsed;
 const {areaSlug,address,city,hours,latitude,longitude,faqs}=parsed.content;
 return {ok:true,areaSlug,expectedRevision:parsed.expectedRevision,patch:section==='sede'?{section,data:{address,city,hours,latitude,longitude}}:{section,data:{faqs}}};
}
