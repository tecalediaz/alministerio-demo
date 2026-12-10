'use client';

import {type MouseEvent, type ReactNode} from 'react';
import {PageHeader} from '@/components/page-header';
import {PendingLink} from '@/components/pending-link';
import {Select} from '@/components/select';
import {useAreaWorkspace} from '@/components/areas/area-workspace-provider';
import {paginaHref, paginaHrefForScopeChange, parsePaginaScope, type PaginaSection} from '@/lib/pagina-web';

function scopeFromHref(href:string|null){
 if(!href)return null;
 try{return new URL(href,'http://local').searchParams.get('area')}catch{return null}
}

export function PaginaWebHeader({
 title,
 section,
 scopeParam,
 tabs,
 scopeOptions,
 showSelector,
 actions,
}:{
 title:string;
 section:PaginaSection;
 scopeParam:string;
 tabs:{id:PaginaSection;label:string}[];
 scopeOptions:{value:string;label:string}[];
 showSelector:boolean;
 actions?:ReactNode;
}){
 const workspace=useAreaWorkspace();
 const navigatingScope=scopeFromHref(workspace?.navigatingHref??null);
 const pending=Boolean(navigatingScope&&navigatingScope!==scopeParam);
 const catalog=workspace?.areas??[];
 const scope=parsePaginaScope(scopeParam,catalog);
 const selector=showSelector
  ? scopeOptions.length===1
   ? <p className="max-w-full truncate text-sm text-[var(--muted)]">{scopeOptions[0].label}</p>
   : <Select
      aria-label="Área de trabajo"
      pending={pending}
      value={scopeParam}
      onChange={(value)=>{
       if(!workspace||value===scopeParam)return;
       workspace.requestAreaNavigation(paginaHrefForScopeChange(workspace.session,section,value,catalog));
      }}
      options={scopeOptions}
      className="w-full lg:w-96"
     />
  : null;

 return <>
  <PageHeader
   title={title}
   className="flex-wrap lg:flex-nowrap [&_.header-controls]:h-auto [&_.header-controls]:w-full [&_.header-controls]:flex-wrap [&_.header-controls]:overflow-visible lg:[&_.header-controls]:w-auto"
   actions={<>{selector? <div className="min-w-0 w-full lg:w-96">{selector}</div>:null}{actions}</>}
  />
  {tabs.length>1 ? (
   <nav aria-label="Secciones de la página web" className="flex flex-wrap gap-2">
    {tabs.map((tab)=>{
     const href=scope?paginaHref(tab.id,scope):paginaHref(tab.id,{kind:'todas'});
     const active=tab.id===section;
     return <PendingLink key={tab.id} href={href} pending={workspace?.navigatingHref===href} aria-current={active?'page':undefined} onClick={(event:MouseEvent<HTMLAnchorElement>)=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      if(active){event.preventDefault();return;}
      if(workspace?.holdUnsavedNavigation(href))event.preventDefault();
     }} className={`ui-btn inline-flex h-10 items-center rounded-full border border-[var(--border)] px-4 text-sm font-medium ${active?'bg-[var(--accent)]/10 text-[var(--accent)]':'bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted-bg)]'}`}>{tab.label}</PendingLink>;
    })}
   </nav>
  ) : null}
 </>;
}
