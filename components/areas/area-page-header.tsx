'use client';

import type {MouseEvent, ReactNode} from 'react';
import {PageHeader} from '@/components/page-header';
import {PendingLink} from '@/components/pending-link';
import {AreaNavigation} from './area-navigation';
import {areaSectionHref, responsibleMinisterioItems, type AreaSection} from '@/lib/area-workspace';
import {useAreaWorkspace} from './area-workspace-provider';

function AreaSectionNav({slug, section}:{slug:string;section:AreaSection}){
 const workspace=useAreaWorkspace();
 if(!workspace)return null;
 const items=responsibleMinisterioItems(workspace.session, slug, workspace.areas);
 if(items.length<2)return null;
 return <nav aria-label="Secciones del área" className="flex flex-wrap gap-2">{items.map(item=>{
  const active=item.href===areaSectionHref(slug, section);
  return <PendingLink key={item.href} href={item.href} pending={workspace.navigatingHref===item.href} aria-current={active?'page':undefined} onClick={(event:MouseEvent<HTMLAnchorElement>)=>{
   if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   if(active){event.preventDefault();return;}
   if(workspace.holdUnsavedNavigation(item.href))event.preventDefault();
  }} className={`ui-btn inline-flex h-10 items-center rounded-full border border-[var(--border)] px-4 text-sm font-medium ${active?'bg-[var(--accent)]/10 text-[var(--accent)]':'bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted-bg)]'}`}>{item.label}</PendingLink>;
 })}</nav>;
}

export function AreaPageHeader({title,slug,section,actions}:{title:string;slug:string;section:AreaSection;actions?:ReactNode}){
 const responsible=useAreaWorkspace()?.session.roleSlug==='area';
 const header=responsible
  ? <PageHeader title={title} className="flex-wrap [&_h1]:whitespace-normal" actions={actions}/>
  : <PageHeader title={title} className="flex-wrap lg:flex-nowrap [&_.header-controls]:h-auto [&_.header-controls]:w-full [&_.header-controls]:flex-wrap [&_.header-controls]:overflow-visible lg:[&_.header-controls]:w-auto" actions={<><div className="min-w-0 w-full lg:w-96"><AreaNavigation slug={slug} active={section}/></div>{actions}</>}/>;
 return <>{header}<AreaSectionNav slug={slug} section={section}/></>;
}
