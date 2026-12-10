import type { SessionPayload } from '@/lib/auth/session';
import {APP_PERMISSIONS_EPOCH,SEED_ROLE_PERMISSIONS} from '@/lib/auth/permissions-catalog';
export function areaTestSession(roleSlug:'admin'|'general'|'area'|'redes_sistemas',areaMemberships:SessionPayload['areaMemberships']=[]):SessionPayload {
 return {sub:'11111111-2222-4333-8444-555555555555',email:'fixture@example.invalid',roleId:'fixture-role',roleName:'Fixture',roleSlug,areaMemberships,permissions:[...SEED_ROLE_PERMISSIONS[roleSlug]],permissionsVersion:APP_PERMISSIONS_EPOCH,accessVersion:2};
}
