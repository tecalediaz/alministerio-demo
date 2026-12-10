import type { SessionPayload } from "./auth/session";
import { canAccessGestiones } from "./auth/roles";
import { canManageAreaContent } from "./auth/area-access";
export function canManageGestionScope(session:SessionPayload|null,areaSlug:string|null,areas?:readonly {slug:string}[]):boolean {
  return Boolean(session && (areaSlug===null?canAccessGestiones(session):canManageAreaContent(session,areaSlug,areas)));
}
export function canChangeGestionScope(session:SessionPayload|null,previous:string|null,next:string|null,areas?:readonly {slug:string}[]):boolean {
  return canManageGestionScope(session,previous,areas)&&canManageGestionScope(session,next,areas);
}
