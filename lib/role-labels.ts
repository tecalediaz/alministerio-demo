export type UserRole = "ADMIN" | "GENERAL" | "AREA";

export const USER_ROLES: UserRole[] = ["ADMIN", "GENERAL", "AREA"];

export const ROLE_LABELS_ES: Record<UserRole, string> = {
  ADMIN: "Admin",
  GENERAL: "Comunicación",
  AREA: "Responsable de área",
};

export function roleLabelEs(role: string): string {
  return ROLE_LABELS_ES[role as UserRole] ?? role;
}
