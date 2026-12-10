import { sql } from "drizzle-orm";
import { users } from "@/db/schema";

/** Recheck the actor inside the write statement, after any awaited upload. */
export function currentAccessWhere(session: { sub: string; roleSlug: string; accessVersion: number }) {
  return sql`EXISTS (SELECT 1 FROM ${users} AS actor
    WHERE actor.id = ${session.sub}::uuid AND actor.app_role = ${session.roleSlug}::app_user_role
      AND actor.registration_status = 'approved' AND actor.access_version = ${session.accessVersion})`;
}
