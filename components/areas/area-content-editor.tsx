import type { AreaContent } from "@/lib/area-content";
import type { SiteGestionDTO } from "@/app/actions/gestiones";
import { AreaContentForm } from "./area-content-form";
import { GestionesAdminClient } from "@/components/gestiones/gestiones-admin-client";
export function AreaContentEditor({areaName,content,items,storageReady}:{areaName:string;content:AreaContent;items:SiteGestionDTO[];storageReady:boolean}){
  return <div className="space-y-8"><AreaContentForm initial={content}/><GestionesAdminClient items={items} storageReady={storageReady} fixedAreaSlug={content.areaSlug} destinations={[{value:content.areaSlug,label:areaName}]}/></div>;
}
