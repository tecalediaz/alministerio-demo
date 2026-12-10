"use client";
import {areaDraftResetKey} from "@/lib/area-workspace";
import {AreaDraftBoundary} from "./area-draft-boundary";
import { useCallback, useId, useState } from "react";
import { saveAreaSedeAction,saveAreaFaqsAction } from "@/app/actions/area-content";
import type { AreaContent, AreaContentState } from "@/lib/area-content";
import { SedeHoursField } from "./sede-hours-field";
import { areaMapUrls, parseCoordinate } from "@/lib/area-map";
import { usePreservedFormAction } from "@/components/use-preserved-form-action";
import { PendingLabel } from "@/components/button-spinner";
import { AreaFaqEditor } from "./area-faq-editor";
import { cardClass, btnPrimary, inputClass, textareaClass, labelClass, sectionTitleClass, formGridClass, formFullWidthClass } from "@/lib/ui/styles";
export function AreaContentForm({initial,section="sede"}:{initial:AreaContent;section?:"sede"|"faqs"}){
  return <AreaContentEditor key={areaDraftResetKey(section,initial.areaSlug)} initial={initial} section={section}/>;
}
function AreaContentEditor({initial,section}:{initial:AreaContent;section:"sede"|"faqs"}){
  const id=useId();const [draft,setDraft]=useState(initial);const [revision,setRevision]=useState(initial.revision);
  const [latitude,setLatitude]=useState(initial.latitude===null?"":String(initial.latitude));
  const [longitude,setLongitude]=useState(initial.longitude===null?"":String(initial.longitude));
  const save=useCallback(async(previous:AreaContentState,data:FormData)=>{
    const result=await (section==="sede"?saveAreaSedeAction:saveAreaFaqsAction)(previous,data);if(result.ok&&result.revision!==undefined)setRevision(result.revision);return result;
  },[section]);
  const [state,submit,pending]=usePreservedFormAction(save,{} as AreaContentState);
  const parsedLatitude=latitude.trim()?parseCoordinate(latitude):null;
  const parsedLongitude=longitude.trim()?parseCoordinate(longitude):null;
  const map=parsedLatitude!==null&&parsedLongitude!==null?areaMapUrls(parsedLatitude,parsedLongitude):null;
  const coordinateHint=!latitude.trim()&&!longitude.trim()
    ?"Completá latitud y longitud para previsualizar la ubicación."
    :!map
      ?"Esas coordenadas no se pueden ubicar. Usá decimal, por ejemplo -29.433, o grados, por ejemplo 29°25'58.9\"S."
      :null;
  function field(key:"address"|"city"|"hours",label:string,maxLength:number,multiline=false){
    const error=state.errors?.[key];const fieldId=`${id}-${key}`;
    const props={id:fieldId,name:key,value:draft[key],maxLength,"aria-invalid":Boolean(error),"aria-describedby":error?`${fieldId}-error`:undefined,onChange:(event:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>setDraft(current=>({...current,[key]:event.target.value}))};
    return <div className={key==="hours"||key==="address"?formFullWidthClass:"min-w-0"}><label className={labelClass} htmlFor={fieldId}>{label}</label>{multiline?<textarea {...props} rows={3} className={`mt-2 ${textareaClass}`}/>:<input {...props} className={`mt-2 ${inputClass}`}/>}{error&&<p id={`${fieldId}-error`} className="mt-2 text-sm text-[var(--destructive)]">{error}</p>}</div>;
  }
  return <AreaDraftBoundary savedVersion={revision}><form onSubmit={submit} className={`${cardClass} min-w-0`}>
    <input type="hidden" name="areaSlug" value={initial.areaSlug}/><input type="hidden" name="revision" value={revision}/><input type="hidden" name="faqs" value={JSON.stringify(draft.faqs)}/>
    <fieldset disabled={pending} className="min-w-0 divide-y divide-[var(--border)]">
      {section==="sede"&&<section className="p-5 sm:p-6"><h2 className={sectionTitleClass}>Sede del área</h2>
        <div className="mt-5 grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,.8fr)]">
          <div className="@container min-w-0"><div className={formGridClass}>
            <input type="hidden" name="city" value={initial.city}/>
            {field("address","Dirección",300)}
            <SedeHoursField id={`${id}-hours`} initial={initial.hours} disabled={pending} error={state.errors?.hours}/>
            {(["latitude","longitude"] as const).map(key=>{const error=state.errors?.[key];return <div key={key}><label className={labelClass} htmlFor={`${id}-${key}`}>{key==="latitude"?"Latitud":"Longitud"}</label><input id={`${id}-${key}`} name={key} inputMode="decimal" value={key==="latitude"?latitude:longitude} onChange={event=>(key==="latitude"?setLatitude:setLongitude)(event.target.value)} className={`mt-2 ${inputClass}`} aria-invalid={Boolean(error)} aria-describedby={error?`${id}-${key}-error`:`${id}-coordinates`}/>{error&&<p id={`${id}-${key}-error`} className="mt-2 text-sm text-[var(--destructive)]">{error}</p>}</div>})}
            <p id={`${id}-coordinates`} className="text-xs leading-relaxed text-[var(--muted)] col-span-full">Ingresá las coordenadas de la sede real para ubicarla en el mapa. Podés obtenerlas desde OpenStreetMap, en decimal o en grados.</p>
          </div></div>
          <div className="min-w-0 self-start xl:sticky xl:top-4">{map?<><iframe key={map.embed} title="Previsualización de la sede del área" src={map.embed} loading="lazy" className="h-64 w-full rounded-2xl border border-[var(--border)]"/><p className="mt-2 text-xs text-[var(--muted)]">© <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> · <a className="underline" href={map.open} target="_blank" rel="noopener noreferrer">Abrir mapa</a></p></>:<div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted)]">{coordinateHint}</div>}</div>
        </div>
      </section>}
      {section==="faqs"&&<div className="p-5 sm:p-6"><AreaFaqEditor items={draft.faqs} onChange={faqs=>setDraft(current=>({...current,faqs}))} disabled={pending} errors={state.errors}/></div>}
    </fieldset>
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] p-5 sm:px-6">
      <div className="min-w-0 flex-1">{state.error?<p role="alert" className="text-sm text-[var(--destructive)]">{state.error}</p>:state.ok?<p role="status" className="text-sm text-[var(--muted)]">Cambios guardados.</p>:null}</div>
      <button type="submit" className={btnPrimary} disabled={pending}><PendingLabel pending={pending} idle="Guardar cambios" busyLabel="Guardando…"/></button>
    </div>
  </form></AreaDraftBoundary>;
}
