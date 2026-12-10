'use client';
import {createContext,useContext,useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {usePathname,useRouter,useSearchParams} from 'next/navigation';
import type {SessionPayload} from '@/lib/auth/session';
import type {AreaOption} from '@/lib/areas/catalog';
import {resolveWorkspaceArea} from '@/lib/area-workspace';
import {ConfirmDeleteDialog} from '@/components/confirm-delete-dialog';

function matchesLocation(pathname:string,search:string,href:string){
 const url=new URL(href,'http://local');
 if(url.pathname!==pathname)return false;
 const target=url.searchParams;
 if([...target.keys()].length===0)return true;
 const current=new URLSearchParams(search);
 for(const [key,value] of target)if(current.get(key)!==value)return false;
 return true;
}

type Workspace={session:SessionPayload;areas:readonly AreaOption[];areaSlug:string|null;navigatingHref:string|null;requestAreaNavigation:(href:string)=>void;holdUnsavedNavigation:(href:string)=>boolean;register:(check:()=>boolean)=>()=>void};
const Context=createContext<Workspace|null>(null);
export function useAreaWorkspace(){return useContext(Context);}
export function AreaWorkspaceProvider({session,areas,children}:{session:SessionPayload;areas:readonly AreaOption[];children:ReactNode}){
 const router=useRouter();const path=usePathname()??'';const search=useSearchParams();const searchKey=search.toString();const checks=useRef(new Set<()=>boolean>());
 const [lastArea,setLastArea]=useState<string|null>(null);const [confirmHref,setConfirmHref]=useState<string|null>(null);const [rawNavigating,setRawNavigating]=useState<string|null>(null);
 const paginaArea=path.startsWith('/pagina/')||path.startsWith('/acreditacion')?search.get('area')??undefined:undefined;
 const paginaSlug=paginaArea&&paginaArea!=='inicio'&&paginaArea!=='todas'?paginaArea:undefined;
 const explicit=path.match(/^\/areas\/([^/]+)/)?.[1]??(path.startsWith('/tramites/')?search.get('area')??undefined:undefined)??paginaSlug;
 const areaSlug=resolveWorkspaceArea(session,explicit??lastArea??undefined,false,areas)?.slug??null;
 const matched=rawNavigating?matchesLocation(path,searchKey,rawNavigating):null;
 const navigatingHref=rawNavigating&&matched===false?rawNavigating:null;
 useEffect(()=>{if(explicit&&resolveWorkspaceArea(session,explicit,false,areas))setLastArea(explicit)},[explicit,session,areas]);
 useEffect(()=>{const onPop=()=>setRawNavigating(null);window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[]);
 useEffect(()=>{if(matched)setRawNavigating(null)},[matched]);
 const register=useCallback((check:()=>boolean)=>{checks.current.add(check);return()=>{checks.current.delete(check)}},[]);
 const holdUnsavedNavigation=useCallback((href:string)=>{const dirty=[...checks.current].some(check=>check());if(dirty){setConfirmHref(href);return true}return false},[]);
 const push=useCallback((href:string)=>{if(matchesLocation(path,searchKey,href))return;setRawNavigating(href);router.push(href)},[path,router,searchKey]);
 const requestAreaNavigation=useCallback((href:string)=>{if(!holdUnsavedNavigation(href))push(href)},[holdUnsavedNavigation,push]);
 return <Context.Provider value={{session,areas,areaSlug,navigatingHref,requestAreaNavigation,holdUnsavedNavigation,register}}>{children}<ConfirmDeleteDialog open={confirmHref!==null} onClose={()=>setConfirmHref(null)} onConfirm={()=>{const href=confirmHref;setConfirmHref(null);if(href)push(href)}} title="Cambios sin guardar" description="Hay datos sin guardar en este formulario. Podés seguir editando o descartarlos para cambiar de área." confirmButtonText="Descartar cambios y cambiar de área" cancelButtonText="Seguir editando"/></Context.Provider>;
}
