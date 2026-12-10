"use client";
import { Select } from "@/components/select";
import { inputClass, textareaClass, labelClass, formGridClass, formWideFieldClass, formFullWidthClass } from "@/lib/ui/styles";
import { GESTION_TITLE_MAX } from "@/lib/gestiones";
export type GestionDestination={value:string;label:string};
export function GestionEditorFields({id,title,setTitle,summary,setSummary,disabled,areaSlug,setAreaSlug,fixedAreaSlug,destinations}:{id:string;title:string;setTitle:(value:string)=>void;summary:string;setSummary:(value:string)=>void;disabled:boolean;areaSlug:string;setAreaSlug:(value:string)=>void;fixedAreaSlug?:string;destinations:GestionDestination[]}){
  return <div className="@container min-w-0"><div className={formGridClass}>
    {fixedAreaSlug!==undefined?<input type="hidden" name="areaSlug" value={fixedAreaSlug}/>:<div><label className={labelClass} htmlFor={`${id}-scope`}>Mostrar en</label><Select id={`${id}-scope`} name="areaSlug" value={areaSlug} onChange={setAreaSlug} options={destinations} disabled={disabled} className="mt-2 w-full"/></div>}
    <div className={fixedAreaSlug!==undefined?formFullWidthClass:formWideFieldClass}><label className={labelClass} htmlFor={`${id}-title`}>Título</label><input id={`${id}-title`} name="title" required maxLength={GESTION_TITLE_MAX} value={title} disabled={disabled} onChange={event=>setTitle(event.target.value)} className={`mt-2 ${inputClass}`}/></div>
    <div className={formFullWidthClass}><label className={labelClass} htmlFor={`${id}-summary`}>Descripción</label><textarea id={`${id}-summary`} name="summary" required rows={4} value={summary} disabled={disabled} onChange={event=>setSummary(event.target.value)} className={`mt-2 ${textareaClass}`}/></div>
  </div></div>;
}
