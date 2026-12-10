/** Independent gate per surface; invalidate immediately when changing query/scope. */
export class CalendarRequestGate {
 private token=0;private key='';
 begin(key:string){this.key=key;return ++this.token;}
 accept(token:number,key:string){return this.token===token&&this.key===key;}
 invalidate(){this.token++;this.key='';}
}
