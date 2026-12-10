'use client';

import {type ReactNode} from 'react';
import {PageHeader} from '@/components/page-header';
import {Select} from '@/components/select';
import {useAreaWorkspace} from '@/components/areas/area-workspace-provider';
import {paginaHrefForScopeChange, type PaginaSection} from '@/lib/pagina-web';

function scopeFromHref(href:string|null){
 if(!href)return null;
 try{return new URL(href,'http://local').searchParams.get('area')}catch{return null}
}

/**
 * Encabezado de las secciones del sitio web (Trámites, Destacados, Preguntas frecuentes, Programas).
 * Las secciones se eligen en la barra lateral; acá queda el área de trabajo y la acción principal.
 */
export function PaginaWebHeader({
 title,
 section,
 scopeParam,
 scopeOptions,
 showSelector,
 actions,
}:{
 title:string;
 section:PaginaSection;
 scopeParam:string;
 scopeOptions:{value:string;label:string}[];
 showSelector:boolean;
 actions?:ReactNode;
}){
 const workspace=useAreaWorkspace();
 const navigatingScope=scopeFromHref(workspace?.navigatingHref??null);
 const pending=Boolean(navigatingScope&&navigatingScope!==scopeParam);
 const catalog=workspace?.areas??[];
 const single=scopeOptions.length===1?scopeOptions[0].label:undefined;

 return <div className="space-y-3">
  <PageHeader title={title} description={showSelector?single:undefined} actions={actions}/>
  {showSelector&&scopeOptions.length>1
   ? <div className="flex flex-wrap items-center gap-2">
      <span id="pagina-area-label" className="text-[13px] text-[var(--muted)]">Área</span>
      <Select
       aria-labelledby="pagina-area-label"
       pending={pending}
       value={scopeParam}
       onChange={(value)=>{
        if(!workspace||value===scopeParam)return;
        workspace.requestAreaNavigation(paginaHrefForScopeChange(workspace.session,section,value,catalog));
       }}
       options={scopeOptions}
       className="w-full min-w-0 sm:w-80"
      />
     </div>
   : null}
 </div>;
}
