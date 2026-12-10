"use client";
import type { AreaFaq } from "@/lib/area-content";
import { btnGhost, btnSecondary, inputClass, textareaClass, labelClass, sectionTitleClass } from "@/lib/ui/styles";
export function AreaFaqEditor({items,onChange,disabled,errors={}}:{items:AreaFaq[];onChange:(items:AreaFaq[])=>void;disabled:boolean;errors?:Record<string,string>}){
  const update=(id:string,patch:Partial<AreaFaq>)=>onChange(items.map(item=>item.id===id?{...item,...patch}:item));
  const move=(index:number,delta:number)=>{const next=[...items];const target=index+delta;if(target<0||target>=next.length)return;[next[index],next[target]]=[next[target],next[index]];onChange(next)};
  return <section className="@container min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className={sectionTitleClass}>Preguntas frecuentes</h2>
      <button type="button" className={btnSecondary} disabled={disabled||items.length>=30} onClick={()=>onChange([...items,{id:crypto.randomUUID(),question:"",answer:"",published:true}])}>Agregar pregunta</button>
    </div>
    {!items.length&&<p className="mt-4 text-sm text-[var(--muted)]">Todavía no hay preguntas. Agregá las consultas más habituales de esta área.</p>}
    {errors.faqs&&<p role="alert" className="mt-3 text-sm text-[var(--destructive)]">{errors.faqs}</p>}
    <div className="mt-4 divide-y divide-[var(--border)]">
      {items.map((item,index)=>{
        const questionError=errors[`faqs.${index}.question`],answerError=errors[`faqs.${index}.answer`];
        return <div key={item.id} className="min-w-0 space-y-4 py-5 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">Pregunta {index+1}</span>
            <div className="flex items-center gap-1">
              <button type="button" className={`${btnGhost} action-tooltip w-10 px-0`} disabled={disabled||index===0} onClick={()=>move(index,-1)} data-tooltip="Subir pregunta" aria-label={`Subir pregunta ${index+1}`}><Arrow up/></button>
              <button type="button" className={`${btnGhost} action-tooltip w-10 px-0`} disabled={disabled||index===items.length-1} onClick={()=>move(index,1)} data-tooltip="Bajar pregunta" aria-label={`Bajar pregunta ${index+1}`}><Arrow/></button>
              <button type="button" className={`${btnGhost} action-tooltip w-10 px-0`} disabled={disabled} onClick={()=>onChange(items.filter(row=>row.id!==item.id))} data-tooltip="Quitar pregunta" aria-label={`Quitar pregunta ${index+1}`}><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 6 12 12M6 18 18 6"/></svg></button>
            </div>
          </div>
          <div className="grid min-w-0 items-start gap-4 @min-[40rem]:grid-cols-2"><div className="min-w-0"><label htmlFor={`faq-${item.id}-question`} className={labelClass}>Pregunta</label><input id={`faq-${item.id}-question`} value={item.question} maxLength={200} disabled={disabled} onChange={event=>update(item.id,{question:event.target.value})} className={`mt-2 ${inputClass}`} aria-invalid={Boolean(questionError)} aria-describedby={questionError?`faq-${item.id}-question-error`:undefined}/>
            {questionError&&<p id={`faq-${item.id}-question-error`} className="mt-2 text-sm text-[var(--destructive)]">{questionError}</p>}</div>
          <div className="min-w-0"><label htmlFor={`faq-${item.id}-answer`} className={labelClass}>Respuesta</label><textarea id={`faq-${item.id}-answer`} rows={3} value={item.answer} maxLength={4000} disabled={disabled} onChange={event=>update(item.id,{answer:event.target.value})} className={`mt-2 ${textareaClass}`} aria-invalid={Boolean(answerError)} aria-describedby={answerError?`faq-${item.id}-answer-error`:undefined}/>
            {answerError&&<p id={`faq-${item.id}-answer-error`} className="mt-2 text-sm text-[var(--destructive)]">{answerError}</p>}</div></div>
          <label className="flex min-h-10 items-center gap-3 text-sm"><input type="checkbox" checked={item.published} disabled={disabled} onChange={event=>update(item.id,{published:event.target.checked})} className="accent-[var(--accent)]"/>Mostrar en la página</label>
        </div>;
      })}
    </div>
  </section>;
}
function Arrow({up=false}:{up?:boolean}){return <svg aria-hidden="true" viewBox="0 0 24 24" className={`size-4 ${up?"rotate-180":""}`} fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 4v16m-6-6 6 6 6-6"/></svg>}
