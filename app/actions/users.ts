"use server";

import { DEMO_USER_LOCKED, isDemoUser } from "@/lib/demo/users";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { canManageUsers } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { parseUserAccess } from "@/lib/auth/user-access-input";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { persistUserAccess, deleteUserWithAdminProtection } from "@/lib/auth/user-access-store";
import { sendAccountApprovedEmail } from "@/lib/auth/account-emails";

async function requireUsersManage() {
  const s = await getSession();
  if (!s || s.roleSlug !== "admin" || !canManageUsers(s)) throw new Error("Sin permiso");
  return s;
}

const updateRoleSchema = z.object({
  userId: z.string().uuid(),
});

export async function updateUserRoleFormAction(formData: FormData) {
  return updateUserRoleAction(formData);
}

export async function updateUserRoleAction(formData: FormData) {
  const session = await requireUsersManage();
  const parsed = updateRoleSchema.safeParse({
    userId: formData.get("userId"),
  });
  if (!parsed.success) return { error: "Datos inválidos" };
  const access = parseUserAccess(formData);
  if (!access.ok) return { error: access.error };
  const known = new Set((await loadAreaOptions()).map((area) => area.slug));
  if (access.areaMemberships.some((membership) => !known.has(membership.areaSlug))) return { error: "Elegí áreas válidas; Todo el ministerio no es una asignación." };
  const { userId } = parsed.data;
  if (isDemoUser(userId)) return { error: DEMO_USER_LOCKED };
  const db = getDb();
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return { error: "Usuario no encontrado" };
  if (target.registrationStatus !== "approved") {
    return { error: "Primero tenés que aceptar la solicitud." };
  }
  const saved = await persistUserAccess(session, userId, access, false);
  if (!saved) return { error: "No se pudo guardar. Debe quedar al menos un administrador activo; volvé a iniciar sesión si cambió tu acceso." };
  revalidatePath("/users");
  revalidatePath("/areas");
  return { ok: true };
}

const pendingUserSchema = z.object({
  userId: z.string().uuid(),
});

export async function approveUserRegistrationAction(
  formData: FormData,
): Promise<{ error?: string; ok?: true; emailed?: boolean }> {
  const session = await requireUsersManage();
  const parsed = pendingUserSchema.safeParse({
    userId: formData.get("userId"),
  });
  if (!parsed.success) return { error: "Datos inválidos." };
  const access = parseUserAccess(formData);
  if (!access.ok) return { error: access.error };
  const known = new Set((await loadAreaOptions()).map((area) => area.slug));
  if (access.areaMemberships.some((membership) => !known.has(membership.areaSlug))) return { error: "Elegí áreas válidas; Todo el ministerio no es una asignación." };
  const updated = await persistUserAccess(session, parsed.data.userId, access, true);

  if (!updated) {
    return { error: "No hay una solicitud pendiente con esa cuenta." };
  }

  revalidatePath("/users");

  // El aviso por correo no frena la aprobación: si falla, se informa y listo.
  let emailed = false;
  try {
    const [approved] = await getDb()
      .select({ email: users.email, displayName: users.displayName })
      .from(users)
      .where(eq(users.id, parsed.data.userId))
      .limit(1);
    if (approved) emailed = await sendAccountApprovedEmail(approved.email, approved.displayName);
  } catch {
    emailed = false;
  }
  return { ok: true, emailed };
}

export async function rejectUserRegistrationAction(
  formData: FormData,
): Promise<{ error?: string; ok?: true }> {
  const session = await requireUsersManage();
  const parsed = pendingUserSchema.safeParse({
    userId: formData.get("userId"),
  });
  if (!parsed.success) return { error: "Datos inválidos." };
  const { userId } = parsed.data;

  if (session.sub === userId) {
    return { error: "No podés rechazar tu propia cuenta." };
  }

  const db = getDb();
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return { error: "Usuario no encontrado." };
  if (target.registrationStatus !== "pending") {
    return { error: "Esa cuenta ya no está pendiente." };
  }

  try {
    const [deleted] = await db
      .delete(users)
      .where(
        and(eq(users.id, userId), eq(users.registrationStatus, "pending")),
      )
      .returning({ id: users.id });
    if (!deleted) {
      return { error: "No se pudo rechazar la solicitud." };
    }
  } catch {
    return { error: "No se pudo rechazar la solicitud. Intentá de nuevo." };
  }

  revalidatePath("/users");
  return { ok: true };
}

function revalidateAfterUserDelete() {
  revalidatePath("/users");
  revalidatePath("/");
}

const deleteAccountSchema = z.object({
  userId: z.string().uuid(),
});

/** Elimina un usuario y limpia referencias en el sistema (FK sin ON DELETE). */
export async function deleteUserAccountAction(
  formData: FormData,
): Promise<{ error?: string; ok?: true }> {
  const session = await getSession();
  if (!session || session.roleSlug !== "admin" || !canManageUsers(session)) {
    return { error: "Sin permiso." };
  }
  const parsed = deleteAccountSchema.safeParse({
    userId: formData.get("userId"),
  });
  if (!parsed.success) {
    return { error: "Datos inválidos." };
  }
  const { userId } = parsed.data;

  if (session.sub === userId) {
    return { error: "No podés eliminar tu propia cuenta." };
  }
  if (isDemoUser(userId)) return { error: DEMO_USER_LOCKED };

  const db = getDb();
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) {
    return { error: "Usuario no encontrado." };
  }

  const deleted = await deleteUserWithAdminProtection(session, userId);
  if (!deleted) return { error: "No se pudo eliminar. Debe quedar al menos un administrador activo." };
  revalidateAfterUserDelete();

  return { ok: true };
}
