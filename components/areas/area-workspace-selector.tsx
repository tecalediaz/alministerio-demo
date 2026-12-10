'use client';
import {canAccessArea,canManageAreaContent} from '@/lib/auth/area-access';
import {areaSectionHref,type AreaSection} from '@/lib/area-workspace';
import {Select} from '@/components/select';
import {useAreaWorkspace} from './area-workspace-provider';

function selectsOtherArea(href:string|null,slug:string){
 if(!href)return false;
 const url=new URL(href,'http://local');
 const fromPath=url.pathname.match(/^\/areas\/([^/]+)/);
 const next=fromPath?decodeURIComponent(fromPath[1]):url.searchParams.get('area');
 return Boolean(next&&next!==slug);
}

export function AreaWorkspaceSelector({section,areaSlug,editable}:{section:AreaSection;areaSlug:string;editable:boolean}){
 void editable;
 const context=useAreaWorkspace();if(!context)return null;
 const options=context.areas.filter(a=>canAccessArea(context.session,a.slug,context.areas));
 if(options.length===1)return <p className="text-sm text-[var(--muted)]">{options[0].name}</p>;
 return <Select aria-label="Área de trabajo" pending={selectsOtherArea(context.navigatingHref,areaSlug)} value={areaSlug} onChange={slug=>{if(slug!==areaSlug)context.requestAreaNavigation(areaSectionHref(slug,section!=='tramites'&&!canManageAreaContent(context.session,slug,context.areas)?'tramites':section))}} options={options.map(a=>({value:a.slug,label:`${a.name}${context.session.roleSlug==='area'?(canManageAreaContent(context.session,a.slug,context.areas)?' · Gestionar contenido':' · Solo consulta'):''}`}))} className="w-full lg:w-96"/>;
}
