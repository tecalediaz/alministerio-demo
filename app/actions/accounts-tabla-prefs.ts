"use server";

import { eq } from "drizzle-orm";
import { revalidateTag, unstable_cache } from "next/cache";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  sanitizeAccountsTablaColumnPrefs,
  type PrefsState,
} from "@/lib/accounts-tabla-column-prefs";
import {
  canAccessAccountsDataTable,
  canManageSocialAccountDocs,
  type Role,
} from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { hasValidAccountsGate } from "@/lib/auth/accounts-gate";

async function loadAccountsTablaColumnPrefsFromDb(userId: string): Promise<PrefsState | null> {
  const db = getDb();
  const [row] = await db
    .select({ prefs: users.accountsTablaColumnPrefs })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (row?.prefs == null) return null;
  return sanitizeAccountsTablaColumnPrefs(row.prefs);
}

export async function getAccountsTablaColumnPrefsForUser(): Promise<PrefsState | null> {
  const session = await getSession();
  if (!session || !canAccessAccountsDataTable(session)) {
    return null;
  }
  if (!(await hasValidAccountsGate(session.sub))) {
    return null;
  }
  const userId = session.sub;
  const run = unstable_cache(
    () => loadAccountsTablaColumnPrefsFromDb(userId),
    ["accounts-tabla-column-prefs", userId],
    { revalidate: 120, tags: [`accounts-tabla-prefs-user-${userId}`] },
  );
  return run();
}

export async function saveAccountsTablaColumnPrefsAction(
  raw: unknown,
): Promise<{ ok: true } | { error: string }> {
  const session = await getSession();
  if (
    !session ||
    !canAccessAccountsDataTable(session) ||
    !canManageSocialAccountDocs(session)
  ) {
    return { error: "Sin permiso" };
  }
  if (!(await hasValidAccountsGate(session.sub))) {
    return { error: "Sin permiso" };
  }
  const sanitized = sanitizeAccountsTablaColumnPrefs(raw);
  const db = getDb();
  await db
    .update(users)
    .set({
      accountsTablaColumnPrefs: sanitized,
      updatedAt: new Date(),
    })
    .where(eq(users.id, session.sub));
  revalidateTag(`accounts-tabla-prefs-user-${session.sub}`);
  return { ok: true };
}
