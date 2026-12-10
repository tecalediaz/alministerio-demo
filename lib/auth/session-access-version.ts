import { APP_PERMISSIONS_EPOCH, normalizeAppRole } from "./permissions-catalog";
import type { SessionPayload } from "./session";

export function sessionAccessIsCurrent(payload: SessionPayload, row: { appRole: string; registrationStatus: string; accessVersion: number } | null | undefined): boolean {
  return Boolean(row && row.registrationStatus === "approved" && normalizeAppRole(row.appRole) === payload.roleSlug &&
    row.accessVersion === payload.accessVersion && payload.permissionsVersion === APP_PERMISSIONS_EPOCH);
}
