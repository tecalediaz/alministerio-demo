'use client';
import {Select} from '@/components/select';
import {useAreaWorkspace} from './area-workspace-provider';

function selectsOtherSede(href:string|null,slug:string){
 if(!href?.startsWith('/sedes'))return false;
 return new URL(href,'http://local').searchParams.get('area')!==slug;
}

export function SedeAreaSelector({areaSlug,options}:{areaSlug:string;options:{slug:string;name:string}[]}){
 const workspace=useAreaWorkspace();
 return <Select aria-label="Área de la sede" pending={selectsOtherSede(workspace?.navigatingHref??null,areaSlug)} value={areaSlug} options={options.map(a=>({value:a.slug,label:a.name}))} onChange={slug=>{if(slug!==areaSlug)workspace?.requestAreaNavigation(`/sedes?area=${encodeURIComponent(slug)}`)}} className="w-full lg:w-96"/>;
}
