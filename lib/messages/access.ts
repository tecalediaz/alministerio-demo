import { hasPermission } from "../auth/permissions";

export function canDeleteMessages(session: { roleSlug: string; permissions: string[] } | null | undefined): boolean {
  return session?.roleSlug === "admin" && hasPermission(session, "route.messages");
}
