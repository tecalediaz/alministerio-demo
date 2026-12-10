import type {ReactNode} from 'react';
import {ActionIcon} from '@/components/action-icon';

export type ActionKind = 'view'|'edit'|'delete'|'publish'|'hide'|'up'|'down';

export function ResponsiveActionLabel({action,text}:{action:ActionKind;text:string}){
 return <span className="inline-flex items-center gap-2">
   <ActionIcon action={action}/>
   <ResponsiveActionText>{text}</ResponsiveActionText>
 </span>;
}

export function ResponsiveActionText({children}:{children:ReactNode}){
 return <span className="sr-only @min-[36rem]:not-sr-only">{children}</span>;
}
