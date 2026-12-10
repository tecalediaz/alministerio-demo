"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { normalizeDisplayName } from "@/lib/display-name";

export type SettingsActionState = { error?: string; ok?: boolean; message?: string };

const displayNameSchema = z.object({
  displayName: z.string().max(120, "Máximo 120 caracteres").optional(),
});

async function requireUserId(): Promise<string | null> {
  const session = await getSession();
  return session?.sub ?? null;
}

export async function updateDisplayNameAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const userId = await requireUserId();
  if (!userId) return { error: "No hay sesión" };

  const parsed = displayNameSchema.safeParse({
    displayName: formData.get("displayName") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const displayName = normalizeDisplayName(parsed.data.displayName);

  const db = getDb();
  await db
    .update(users)
    .set({ displayName, updatedAt: new Date() })
    .where(eq(users.id, userId));

  revalidatePath("/", "layout");
  return { ok: true, message: "Nombre actualizado" };
}
