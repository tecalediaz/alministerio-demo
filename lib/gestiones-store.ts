import { neon } from "@/db/postgres";
type Actor={sub:string;accessVersion:number};
export type GestionContent={areaSlug:string|null;title:string;summary:string;imageAlt:string;href:string|null;imageUrl?:string;imageKey?:string};
export type GestionMutation={op:"create";id:string;content:GestionContent;published?:boolean}|{op:"update";id:string;content:GestionContent;previousImageKey?:string|null}|{op:"delete";id:string}|{op:"publish";id:string;published:boolean};
function permission(scope:string){return `(u.app_role IN ('admin','redes_sistemas') OR (u.app_role='area' AND ${scope} IS NOT NULL AND EXISTS(SELECT 1 FROM user_area_memberships m WHERE m.user_id=u.id AND m.area_slug=${scope} AND m.can_manage_content)))`;}
function guard(...scopes:string[]){return `EXISTS(SELECT 1 FROM users u WHERE u.id=$1::uuid AND u.access_version=$2 AND u.registration_status='approved' AND ${scopes.map(permission).join(" AND ")})`;}
const input=`SELECT * FROM jsonb_to_record($4::jsonb) AS x("areaSlug" text,title text,summary text,"imageUrl" text,"imageKey" text,"imageAlt" text,href text)`;
export function buildGestionMutationQuery(actor:Actor,mutation:GestionMutation){
  const values:unknown[]=[actor.sub,actor.accessVersion,mutation.id];
  let text:string;
  if(mutation.op==="create"){
    // Sin `published` se publica al crear (comportamiento original); en false queda como borrador.
    values.push(JSON.stringify(mutation.content),mutation.published!==false);
    text=`WITH input AS (${input}) INSERT INTO site_gestiones(id,title,summary,image_url,image_key,image_alt,href,area_slug,published,published_at,sort_order)
      SELECT $3::uuid,x.title,x.summary,x."imageUrl",x."imageKey",x."imageAlt",x.href,x."areaSlug",$5::boolean,CASE WHEN $5::boolean THEN now() END,0 FROM input x WHERE ${guard('x."areaSlug"')} RETURNING id`;
  }else if(mutation.op==="update"){
    values.push(JSON.stringify(mutation.content),mutation.previousImageKey??null);
    text=`WITH input AS (${input}) UPDATE site_gestiones g SET title=x.title,summary=x.summary,image_alt=x."imageAlt",href=x.href,area_slug=x."areaSlug",
      image_url=COALESCE(x."imageUrl",g.image_url),image_key=CASE WHEN x."imageUrl" IS NOT NULL THEN x."imageKey" ELSE g.image_key END,updated_at=now()
      FROM input x WHERE g.id=$3::uuid AND ${guard("g.area_slug",'x."areaSlug"')}
      AND (x."imageUrl" IS NULL OR g.image_key IS NOT DISTINCT FROM $5::text) RETURNING g.id`;
  }else if(mutation.op==="delete")text=`DELETE FROM site_gestiones g WHERE g.id=$3::uuid AND ${guard("g.area_slug")} RETURNING g.id,g.image_key,g.area_slug`;
  else if(mutation.op==="publish") {
    values.push(mutation.published);
    text=`UPDATE site_gestiones g SET published=$4,published_at=CASE WHEN $4 THEN COALESCE(g.published_at,now()) ELSE g.published_at END,updated_at=now() WHERE g.id=$3::uuid AND ${guard("g.area_slug")} RETURNING g.id`;
  }
  else throw new Error("Invalid publication mutation");
  return {text,values};
}
export function buildGestionOrderQuery(actor:Actor,id:string,direction:"up"|"down",areaSlug:string|null){
  return {values:[actor.sub,actor.accessVersion,id,areaSlug,direction==="up"?-1:1],text:`WITH locked AS MATERIALIZED (
    SELECT g.id,g.sort_order,g.published_at,g.created_at FROM site_gestiones g
    WHERE g.area_slug IS NOT DISTINCT FROM $4::text AND ${guard("g.area_slug")} ORDER BY g.id FOR UPDATE
  ), ranked AS (SELECT id,row_number() OVER(ORDER BY sort_order,published_at DESC NULLS LAST,created_at DESC,id)::integer AS pos FROM locked),
  target AS (SELECT pos FROM ranked WHERE id=$3::uuid), changed AS (
    UPDATE site_gestiones g SET sort_order=CASE WHEN r.id=$3::uuid THEN t.pos+$5::integer WHEN r.pos=t.pos+$5::integer THEN t.pos ELSE r.pos END,updated_at=now()
    FROM ranked r CROSS JOIN target t WHERE g.id=r.id AND EXISTS(SELECT 1 FROM ranked n WHERE n.pos=t.pos+$5::integer) RETURNING g.id
  ) SELECT id FROM locked WHERE id=$3::uuid`};
}
export async function executeGestionQuery(query:{text:string;values:unknown[]}){
  if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL missing");
  return neon(process.env.DATABASE_URL).query(query.text,query.values);
}
