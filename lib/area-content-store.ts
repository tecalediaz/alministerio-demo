import { neon } from "@/db/postgres";
import type { AreaContentInput } from "./area-content";

type Actor={sub:string;accessVersion:number};
function buildProfileQuery(actor:Actor,content:AreaContentInput,expectedRevision:number,partial=false){
  return {text:`WITH allowed AS (
    SELECT u.id FROM users u WHERE u.id=$1::uuid AND u.access_version=$2 AND u.registration_status='approved'
      AND (u.app_role='admin' ${partial?`OR ($6::text='faqs' AND (u.app_role='redes_sistemas' OR (u.app_role='area' AND EXISTS (
        SELECT 1 FROM user_area_memberships m WHERE m.user_id=u.id AND m.area_slug=$3 AND m.can_manage_content))))`:''})
  ), input AS (
    SELECT * FROM jsonb_to_record($5::jsonb) AS x(address text,city text,hours text,latitude double precision,longitude double precision,faqs jsonb)
  ), updated AS (
    UPDATE site_area_content p SET address=x.address,city=x.city,hours=x.hours,latitude=x.latitude,longitude=x.longitude,
      faqs=x.faqs,revision=p.revision+1,updated_at=now()
    FROM input x WHERE p.area_slug=$3 AND p.revision=$4 AND EXISTS(SELECT 1 FROM allowed) RETURNING p.revision
  ), inserted AS (
    INSERT INTO site_area_content(area_slug,address,city,hours,latitude,longitude,faqs,revision)
    SELECT $3,x.address,x.city,x.hours,x.latitude,x.longitude,x.faqs,1 FROM input x
    WHERE $4=0 AND EXISTS(SELECT 1 FROM allowed) ON CONFLICT(area_slug) DO NOTHING RETURNING revision
  ), changed AS (SELECT revision FROM updated UNION ALL SELECT revision FROM inserted)
  SELECT 'saved' AS status,revision FROM changed UNION ALL
  SELECT CASE WHEN EXISTS(SELECT 1 FROM allowed) THEN 'conflict' ELSE 'forbidden' END,NULL::integer WHERE NOT EXISTS(SELECT 1 FROM changed)`,
  values:[actor.sub,actor.accessVersion,content.areaSlug,expectedRevision,JSON.stringify(content)]};
}
export function buildAreaContentSaveQuery(actor:Actor,content:AreaContentInput,expectedRevision:number){
 return buildProfileQuery(actor,content,expectedRevision);
}
export async function persistAreaContent(actor:Actor,content:AreaContentInput,expectedRevision:number):Promise<{status:"saved"|"conflict"|"forbidden";revision?:number}>{
  if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL missing");
  const q=buildAreaContentSaveQuery(actor,content,expectedRevision);
  const result=await neon(process.env.DATABASE_URL).query(q.text,q.values);
  const row=result[0];
  if(row?.status==="saved")return {status:"saved",revision:Number(row.revision)};
  if(row?.status==="conflict"||row?.status==="forbidden")return {status:row.status};
  throw new Error("Unexpected profile persistence result");
}

export function buildAreaSectionSaveQuery(actor:Actor,areaSlug:string,expectedRevision:number,patch:import('./area-content').AreaProfilePatch){
 const full={areaSlug,address:'',city:'',hours:'',latitude:null,longitude:null,faqs:[],...patch.data};
 const q=buildProfileQuery(actor,full,expectedRevision,true);
 const columns=['address','city','hours','latitude','longitude','faqs'];
 for(const column of columns)q.text=q.text.replace(`${column}=x.${column}`,`${column}=CASE WHEN $6::text='${column==='faqs'?'faqs':'sede'}' THEN x.${column} ELSE p.${column} END`);
 return {...q,values:[...q.values,patch.section]};
}
export async function persistAreaSection(actor:Actor,areaSlug:string,expectedRevision:number,patch:import('./area-content').AreaProfilePatch){
 if(!process.env.DATABASE_URL)throw Error('DATABASE_URL missing');
 const q=buildAreaSectionSaveQuery(actor,areaSlug,expectedRevision,patch);
 const [row]=await neon(process.env.DATABASE_URL).query(q.text,q.values);
 if(row?.status==='saved')return {status:'saved' as const,revision:Number(row.revision)};
 if(row?.status==='conflict'||row?.status==='forbidden')return {status:row.status as 'conflict'|'forbidden'};
 throw Error('Unexpected profile persistence result');
}
