import {canAccessArea,canManageAreaContent,type AreaAccessSession} from './auth/area-access';
import {canAccessPaginaWeb,defaultPaginaHref,paginaHref,type PaginaSession} from './pagina-web';
type AreaChoice={slug:string;name:string};
export type AreaSection='tramites'|'destacados'|'preguntas-frecuentes'|'sede';
export function areaSectionHref(slug:string,section:AreaSection){return paginaHref(section,{kind:'area',slug});}
export function resolveWorkspaceArea(session:AreaAccessSession,requested:unknown,editable:boolean,areas:readonly AreaChoice[]){
 const allowed=areas.filter(a=>editable?canManageAreaContent(session,a.slug,areas):canAccessArea(session,a.slug,areas));
 return (requested===undefined||requested===null?(allowed.find(a=>canManageAreaContent(session,a.slug,areas))??allowed[0]):allowed.find(a=>a.slug===requested))??null;
}
export function responsibleMinisterioItems(session:AreaAccessSession,slug:string,areas:readonly AreaChoice[]){
 if(!canAccessArea(session,slug,areas))return [];
 return [{label:'Trámites',section:'tramites' as const},...(canManageAreaContent(session,slug,areas)?[{label:'Destacados',section:'destacados' as const},{label:'Preguntas frecuentes',section:'preguntas-frecuentes' as const}]:[])].map(i=>({label:i.label,href:areaSectionHref(slug,i.section)}));
}
/** New key when the editor must remount. Hidden areaSlug follows the page, field state does not; without a remount the guard reads that slug change as an unsaved edit. */
export function areaDraftResetKey(section:string,areaSlug:string){return `${section}:${areaSlug}`;}
export function snapshotAreaFormEntries(entries:Iterable<[string,FormDataEntryValue]>):string {
 return JSON.stringify([...entries].filter(([key])=>!['revision','expectedRevision'].includes(key)).map(([key,value])=>[key,typeof value==='string'?value:(!value.name&&value.size===0)?null:{name:value.name,size:value.size,type:value.type,lastModified:value.lastModified}]));
}
export function shouldGuardWorkspaceNavigation(pathname:string){
 return pathname.startsWith('/pagina')||pathname.startsWith('/areas/')||pathname.startsWith('/tramites/')||pathname.startsWith('/acreditacion')||pathname==='/sedes';
}

/** Áreas que puede abrir esta sesión. Admin y Redes ven el catálogo; el resto, solo las suyas. */
export function areasForIndex(session:AreaAccessSession,areas:readonly AreaChoice[]){
 return areas.filter(area=>canAccessArea(session,area.slug,areas));
}
export function areaWorkspacePath(slug:string){
 return paginaHref('tramites',{kind:'area',slug});
}
/** Destino de Página Web para quien llegue por /areas. */
export function areasIndexRedirect(session:AreaAccessSession,areas:readonly AreaChoice[]):string|null{
 return canAccessPaginaWeb(session,areas)?defaultPaginaHref(session as PaginaSession,areas):null;
}
