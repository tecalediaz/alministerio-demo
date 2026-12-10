export function ActionIcon({action}:{action:'view'|'edit'|'delete'|'publish'|'hide'|'up'|'down'}){
 return <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
 {action==='up'||action==='down'?<path d={action==='up'?'M12 20V4m-6 6 6-6 6 6':'M12 4v16m-6-6 6 6 6-6'}/>:action==='view'?<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>:action==='edit'?<><path d="m16 3 5 5-12 12-6 1 1-6L16 3Z"/><path d="m13 6 5 5"/></>:action==='delete'?<><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></>:<><path d={action==='publish'?'m7 10 5-5 5 5M12 5v12':'M7 14l5 5 5-5M12 19V7'}/><path d="M4 19v2h16v-2"/></>}
 </svg>;
}
