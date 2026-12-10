import type {AreaOption} from '@/lib/areas/catalog';
import {canEditCalendarScope,resolveCalendarSelection,type CalendarActor,type CalendarSelection} from './calendar-access';
import type {AlCalendarEventMemoryRow,AlCalendarEventDTO} from './calendar-data';
export function validateCalendarBatchTargets(actor:CalendarActor,items:{areaSlug:string|null}[],areas:readonly AreaOption[]):{ok:true}|{ok:false;error:string}{
 return items.length>0&&items.length<=40&&items.every(i=>Object.hasOwn(i,'areaSlug')&&canEditCalendarScope(actor,i.areaSlug,areas))?{ok:true}:{ok:false,error:'Elegí una agenda autorizada para todos los eventos (máximo 40).'};
}
export function calendarAiDestination(actor:CalendarActor,raw:unknown,areas:readonly AreaOption[]){
 const s=resolveCalendarSelection(actor,raw,areas);
 if(!s.ok)return s;
 if(s.selection.kind==='all'||!canEditCalendarScope(actor,s.selection.kind==='area'?s.selection.areaSlug:null,areas))return {ok:false as const,error:'Elegí la agenda donde se crearán los eventos.'};
 return s;
}
export async function prepareCalendarAiContext(actor:CalendarActor,selection:unknown,range:{start:Date;end:Date},readers:{recent:(a:CalendarActor,n:number,s:CalendarSelection)=>Promise<AlCalendarEventMemoryRow[]>;inRange:(a:CalendarActor,start:Date,end:Date,s:CalendarSelection)=>Promise<AlCalendarEventDTO[]>},areas:readonly AreaOption[]){
 const s=calendarAiDestination(actor,selection,areas);if(!s.ok)return s;
 const [memory,existing]=await Promise.all([readers.recent(actor,80,s.selection),readers.inRange(actor,range.start,range.end,s.selection)]);
 return {ok:true as const,memory,existing};
}
