import { asc, desc, sql } from "drizzle-orm";
import { siteGestiones } from "@/db/schema";

/** Keep the editorial list and the database reorder operation in the same order. */
export function gestionAdminOrder() {
  return [asc(siteGestiones.sortOrder), sql`${siteGestiones.publishedAt} DESC NULLS LAST`, desc(siteGestiones.createdAt), asc(siteGestiones.id)];
}
