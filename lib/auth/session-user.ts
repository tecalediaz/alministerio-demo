import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";

export type SessionUserRow = {
  appRole: (typeof users.$inferSelect)["appRole"];
  registrationStatus: (typeof users.$inferSelect)["registrationStatus"];
  accessVersion: number;
  displayName: string | null;
  phone: string | null;
};

/** Una sola lectura del usuario de la sesión por request. La usan el JWT, el layout y el inicio. */
export const loadSessionUser = cache(async (userId: string): Promise<SessionUserRow | null> => {
  const [row] = await getDb()
    .select({
      appRole: users.appRole,
      registrationStatus: users.registrationStatus,
      accessVersion: users.accessVersion,
      displayName: users.displayName,
      phone: users.phone,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row ?? null;
});
