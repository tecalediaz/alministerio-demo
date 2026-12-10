'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {snapshotAreaFormEntries} from '@/lib/area-workspace';
import {useAreaWorkspace} from './area-workspace-provider';
export function AreaDraftBoundary({savedVersion,children}:{savedVersion:string|number;children:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);const register=useAreaWorkspace()?.register;
 useEffect(()=>{
  const current=()=>JSON.stringify([...ref.current?.querySelectorAll('form')??[]].map(form=>snapshotAreaFormEntries(new FormData(form))));
  const baseline=current();return register?.(()=>current()!==baseline);
 },[register,savedVersion]);
 return <div ref={ref}>{children}</div>;
}
