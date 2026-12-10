'use client';

import {useState,type ReactNode} from 'react';
import Image from 'next/image';
import {PageHeader} from '@/components/page-header';
import {PendingLink} from '@/components/pending-link';
import {DownloadButton} from '@/components/download-button';
import {TramiteEditor} from './tramite-editor';
import type {SiteTramiteDTO} from '@/app/actions/tramites';
import type {SiteTramiteFormField} from '@/lib/site-tramites';
import {TRAMITE_FORM_FIELD_LABELS} from '@/lib/site-tramites';
import {tramiteKindLabels} from '@/lib/tramite-types';
import {submissionAnswerLabel} from '@/lib/submission-tools';
import {registrationCode,registeredPersonName} from '@/lib/registration-receipt';
import {btnGhost,btnSecondary,cardClass} from '@/lib/ui/styles';
import {useAreaWorkspace} from '@/components/areas/area-workspace-provider';
import {AnimatedCollapse,AnimatedDisclosure} from '@/components/animated-disclosure';

export type TramiteResult={id:string;areaSlug:string;tramiteTitle:string;createdAt:string;fieldsSnapshot:SiteTramiteFormField[];answers:Record<string,string>};
function dateLabel(value:string){return new Date(value).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',dateStyle:'medium',timeStyle:'short'});}
function resultType(kind:SiteTramiteDTO['kind']){return kind==='inscripcion'?'Inscripciones':kind==='turnos'||kind==='actividad'?'Reservas':'Solicitudes';}

function InformationTable({rows,label}:{rows:[string,ReactNode][];label:string}){
 return <table className="w-full table-fixed text-left text-sm" aria-label={label}><tbody className="divide-y divide-[var(--border)]">{rows.map(([title,value],index)=><tr key={`${index}:${title}`}><th scope="row" className="w-[36%] break-words px-4 py-2.5 align-top font-medium text-[var(--muted)] sm:w-[28%] sm:px-5">{title}</th><td className="whitespace-pre-wrap break-words px-4 py-2.5 align-top [overflow-wrap:anywhere] sm:px-5">{value}</td></tr>)}</tbody></table>;
}

function AdditionalInformation({items}:{items:string[][]}){
 return <AnimatedDisclosure className="mt-5" label={items.map(([label])=>label).join(' · ')}>
   <dl className="grid gap-5 pt-4 sm:grid-cols-2">{items.map(([label,value])=><div key={label} className={`min-w-0 ${items.length===1?'sm:col-span-2':''}`}><dt className="text-xs font-medium text-[var(--muted)]">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{value}</dd></div>)}</dl>
 </AnimatedDisclosure>;
}

function ResultRow({row,registration,selected,showArea}:{row:TramiteResult;registration:boolean;selected:boolean;showArea:boolean}){
 const name=registeredPersonName(row.fieldsSnapshot,row.answers);
 const areaName=useAreaWorkspace()?.areas.find(area=>area.slug===row.areaSlug)?.name??row.areaSlug;
 return <AnimatedDisclosure id={`solicitud-${row.id}`} defaultOpen={selected} indicator={false} className="border-t border-[var(--border)] first:border-t-0" triggerClassName="flex-wrap gap-x-6 gap-y-2 p-4 sm:p-5" label={open=><>
     <span className="min-w-0 flex-1"><span className="block break-words font-medium">{name||'Solicitud recibida'}</span><span className="mt-1 block text-xs font-normal text-[var(--muted)]">{dateLabel(row.createdAt)}{showArea?` · ${areaName}`:''}</span></span>
     <span className="max-w-full break-all font-mono text-xs font-normal text-[var(--muted)]">{registration?registrationCode(row.id):row.id}</span>
     <span className="text-sm text-[var(--accent)]">{open?'Ocultar detalle':'Ver detalle'}<span aria-hidden className={`ml-2 inline-block transition-transform duration-200 motion-reduce:transition-none ${open?'rotate-180':''}`}>⌄</span></span>
   </>}>
   <div className="border-t border-[var(--border)] bg-[var(--muted-bg)]/20"><InformationTable label="Respuestas de la solicitud" rows={row.fieldsSnapshot.map(field=>[field.label,submissionAnswerLabel(field,row.answers[field.name]??'')||'—'])}/></div>
 </AnimatedDisclosure>;
}

function TramiteOverview({item,historicalOnly,canEdit}:{item:SiteTramiteDTO;historicalOnly:boolean;canEdit:boolean}){
 const areaName=useAreaWorkspace()?.areas.find(area=>area.slug===item.areaSlug)?.name??item.areaSlug;
 const kind=item.kind==='actividad'?'Turnos':item.kind==='pagos'?'Programa':tramiteKindLabels[item.kind];
 const schedule=item.typeConfig.activitySchedule??[];
 const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
 const additional=[['Requisitos',item.requirements],['Notas',item.notes],['Indicaciones',item.how]].filter(([,value])=>value);
 return <section className={`${cardClass} min-w-0 p-5 sm:p-6`} aria-label="Información del trámite">
   <div className="grid gap-6 sm:grid-cols-[7rem_minmax(0,1fr)]">
     {item.imageUrl?<Image src={item.imageUrl} alt={`Portada de ${item.title}`} width={112} height={149} unoptimized className="aspect-[3/4] w-28 rounded-xl object-cover"/>:null}
     <div className={`min-w-0 ${!item.imageUrl?'sm:col-span-2':''}`}>
       <div className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-[var(--muted-bg)] px-3 py-1">{kind}</span><span className="rounded-full bg-[var(--muted-bg)] px-3 py-1">{historicalOnly?'Histórico':item.deletedAt?'Eliminado':item.archivedAt?'Archivado':item.published?'Publicado':'Borrador'}</span></div>
       <p className="mt-3 text-sm text-[var(--muted)]">{areaName}</p>
       {historicalOnly?<p className="mt-3 text-sm">Resultados conservados para esta área. La configuración actual pertenece a otra área.</p>:<>
         {item.summary&&<p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{item.summary}</p>}
         <p className="mt-3 break-all text-xs text-[var(--muted)]">/tramites/{item.slug}</p>
       </>}
     </div>
   </div>
   {!historicalOnly&&<div className="-mx-5 mt-4 border-y border-[var(--border)] sm:-mx-6"><InformationTable label="Configuración del trámite" rows={[
    ...([["Quién puede acceder",item.who],...(canEdit?[["Correo para avisos",item.notificationEmail??''],["Posición",String(item.sortOrder)]]:[])] as [string,ReactNode][]).filter(([,value])=>value),
    ...(item.typeConfig.registration?[["Inscripción",<span key="registration">Cupo: {item.typeConfig.registration.capacity}{canEdit&&item.registrationCount!==undefined?` · ${item.registrationCount} confirmadas`:''} · Cierre manual {item.typeConfig.registration.closed?'activado':'desactivado'}{item.typeConfig.registration.opensAt&&<><br/>Apertura: {dateLabel(item.typeConfig.registration.opensAt)}</>}{item.typeConfig.registration.closesAt&&<><br/>Cierre: {dateLabel(item.typeConfig.registration.closesAt)}</>}</span>] as [string,ReactNode]]:[]),
    ...(schedule.length?[["Días y horarios",<div key="schedule" className="space-y-1">{schedule.map((entry,i)=><p key={i}>{entry.days.map(d=>days[d]).join(', ')} · {entry.start}–{entry.end}</p>)}</div>] as [string,ReactNode]]:[]),
    ...(item.typeConfig.slots.length?[["Fechas y cupos",<div key="slots" className="space-y-1">{item.typeConfig.slots.map(slot=><p key={slot.id}>{dateLabel(slot.date)} · {slot.location} · Cupo {slot.capacity}{canEdit&&item.bookingCounts?` · ${item.bookingCounts[slot.id]??0} reservas`:''}</p>)}</div>] as [string,ReactNode]]:[]),
    ...(item.typeConfig.documents.length?[["Documentos",<ul key="documents" className="space-y-1">{item.typeConfig.documents.map((d,i)=><li key={d.id??i}>{d.url?<a className="text-[var(--accent)] underline" href={d.url} target="_blank" rel="noopener noreferrer">{d.title}</a>:d.title}</li>)}</ul>] as [string,ReactNode]]:[]),
   ]}/></div>}
   {!historicalOnly&&additional.length>0&&<AdditionalInformation items={additional}/>}
   {item.formFields.length>0&&<AnimatedDisclosure className="mt-4" label={`Campos del formulario (${item.formFields.length})`}><div className="pt-3"><table className="w-full table-fixed text-left text-xs sm:text-sm" aria-label="Campos configurados"><thead className="bg-[var(--muted-bg)]/40 text-xs text-[var(--muted)]"><tr><th scope="col" className="w-[45%] px-3 py-2 font-medium">Nombre</th><th scope="col" className="px-3 py-2 font-medium">Tipo y opciones</th><th scope="col" className="w-20 px-3 py-2 font-medium sm:w-28">Obligatorio</th></tr></thead><tbody className="divide-y divide-[var(--border)]">{item.formFields.map(f=><tr key={f.id}><th scope="row" className="break-words px-3 py-2.5 align-top font-medium">{f.label}</th><td className="break-words px-3 py-2.5 align-top">{TRAMITE_FORM_FIELD_LABELS[f.type]}{Boolean(f.options?.length)&&<AnimatedDisclosure className="mt-1" triggerClassName="text-xs text-[var(--accent)]" label={`Opciones (${f.options?.length})`}><ul className="space-y-1 pt-2">{f.options?.map(o=><li key={o.value}>{o.label}</li>)}</ul></AnimatedDisclosure>}</td><td className="px-3 py-2.5 align-top">{f.required?'Sí':'No'}</td></tr>)}</tbody></table></div></AnimatedDisclosure>}

 </section>;
}

export function TramiteWorkspace({item,canEdit,historicalOnly,results,selected,total,page,areaSlug,backHref,areaOptions,storageReady,showArea,initialEditing=false}:{item:SiteTramiteDTO;canEdit:boolean;historicalOnly:boolean;results:TramiteResult[];selected:TramiteResult|null;total:number;page:number;areaSlug?:string;backHref:string;areaOptions:{slug:string;name:string}[];storageReady:boolean;showArea:boolean;initialEditing?:boolean}){
 const [editorOpened,setEditorOpened]=useState(initialEditing),[editing,setEditing]=useState(initialEditing);
 const context=useAreaWorkspace();
 const params=new URLSearchParams(areaSlug?{area:areaSlug}:{});
 const pageHref=(n:number)=>{const q=new URLSearchParams(params);q.set('pagina',String(n));return `/tramites/${item.id}?${q}#resultados`};
 const exportHref=`/api/tramites/${item.id}/export${params.size?`?${params}`:''}`;
 const rows=selected&&!results.some(r=>r.id===selected.id)?[selected,...results]:results;
 return <div className="space-y-6 pb-12">
   <PageHeader title={item.title} className="flex-wrap [&_h1]:whitespace-normal [&_h1]:break-words" actions={<>
     {canEdit&&<button type="button" className={btnSecondary} aria-expanded={editing} aria-controls="tramite-editor" onClick={()=>{setEditorOpened(true);setEditing(v=>!v)}}>{editing?'Ocultar edición':'Editar trámite'}</button>}
     <PendingLink href={backHref} pending={context?.navigatingHref===backHref} className={btnGhost} onClick={e=>{if(!context||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;if(context.holdUnsavedNavigation(backHref))e.preventDefault()}}>Volver</PendingLink>
   </>}/>
   <TramiteOverview item={item} historicalOnly={historicalOnly} canEdit={canEdit}/>
   {editorOpened&&canEdit&&<AnimatedCollapse id="tramite-editor" open={editing} animateMount={!initialEditing}><h2 className="mb-5 text-lg font-semibold">Editar trámite</h2><TramiteEditor item={item} areaOptions={areaOptions} storageReady={storageReady}/></AnimatedCollapse>}
   <section id="resultados" className={`${cardClass} min-w-0 scroll-mt-6`}>
     <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"><h2 className="text-lg font-semibold">{resultType(item.kind)} <span className="ml-1 text-sm font-normal text-[var(--muted)]">({total})</span></h2>{total>0&&<DownloadButton href={exportHref} filename={`resultados-${item.id}.csv`} label="Exportar CSV" busyLabel="Exportando…" expectedContentType="text/csv"/>}</div>
     {rows.length?rows.map(r=><ResultRow key={r.id} row={r} registration={item.kind==='inscripcion'} selected={selected?.id===r.id} showArea={showArea}/>):<p className="border-t border-[var(--border)] p-5 text-sm text-[var(--muted)]">{item.kind==='documentos'?'Este trámite ofrece documentos para descargar y no recibe envíos.':`Todavía no hay ${resultType(item.kind).toLocaleLowerCase('es-AR')} recibidas para este trámite.`}</p>}
     {(page>1||page*50<total)&&<nav aria-label="Paginación de resultados" className="flex justify-end gap-2 border-t border-[var(--border)] p-4">{page>1&&<PendingLink className={btnSecondary} href={pageHref(page-1)}>Anterior</PendingLink>}{page*50<total&&<PendingLink className={btnSecondary} href={pageHref(page+1)}>Siguiente</PendingLink>}</nav>}
   </section>
 </div>;
}
