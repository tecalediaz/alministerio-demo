export function isTramiteVisible(item:{published:boolean;deletedAt:string|null},filter:string):boolean {
 if(filter==='eliminados')return Boolean(item.deletedAt);
 if(item.deletedAt)return false;
 if(filter==='publicados')return item.published;
 if(filter==='borradores')return !item.published;
 return filter==='todos';
}
