"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { loadSessionPayloadForUserId } from "@/lib/auth/load-session-payload";
import {
  clearSessionCookie,
  setSessionCookie,
  signSession,
} from "@/lib/auth/session";
import { clearAccountsGateCookie } from "@/lib/auth/accounts-gate";
import { parseArPhoneE164 } from "@/lib/phone-ar";
import { normalizeDisplayName } from "@/lib/display-name";
import { safeSessionNextPath } from "@/lib/auth/route-access";
import { isDemoMode } from "@/lib/demo/mode";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Mínimo 8 caracteres"),
  displayName: z.string().max(120).optional(),
  phoneLocal: z.string().optional(),
});

export type ActionState = {
  error?: string;
  ok?: boolean;
  /** Mensaje de éxito (p. ej. registro pendiente de aprobación). */
  message?: string;
  /** Correo con solicitud ya pendiente: el form muestra el aviso con contacto. */
  pendingDuplicate?: boolean;
  /** Para el login: rellenar de nuevo el correo tras un error. */
  preservedEmail?: string;
  /** Solo login: vaciar el campo contraseña (p. ej. clave incorrecta). */
  clearPassword?: boolean;
};

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

async function findUserByEmail(email: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);
  return row ?? null;
}

function pendingDuplicateState(): ActionState {
  return {
    pendingDuplicate: true,
    error:
      "Ese correo ya está pendiente de aprobación. Esperá a que un administrador acepte la solicitud, o contactate con el desarrollador de la página en tecalediaz.com.",
  };
}

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; cause?: { code?: string } };
  return e.code === "23505" || e.cause?.code === "23505";
}

export async function registerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (isDemoMode()) return { error: "El registro está desactivado en la demo. Entrá con uno de los perfiles de prueba." };
  const parsed = registerSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    displayName: formData.get("displayName") || undefined,
    phoneLocal: String(formData.get("phoneLocal") ?? ""),
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }
  const email = normalizeEmail(parsed.data.email);
  const { password, displayName, phoneLocal } = parsed.data;
  const phone = parseArPhoneE164(phoneLocal ?? "");
  if (!phone) {
    return {
      error: "Celular inválido. Ingresá exactamente 10 dígitos, sin el +54.",
    };
  }
  const db = getDb();

  const existing = await findUserByEmail(email);
  if (existing) {
    if (existing.registrationStatus === "pending") {
      return pendingDuplicateState();
    }
    return { error: "Ese email ya está registrado." };
  }

  if (phone) {
    const taken = await db.select().from(users).where(eq(users.phone, phone));
    if (taken.length > 0) {
      return { error: "Ese número de celular ya está registrado." };
    }
  }

  const passwordHash = await hashPassword(password);

  let created: { id: string } | undefined;
  try {
    const [row] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        displayName: normalizeDisplayName(displayName),
        phone: phone ?? null,
        appRole: "general",
        registrationStatus: "pending",
      })
      .returning({ id: users.id });
    created = row;
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const again = await findUserByEmail(email);
    if (again?.registrationStatus === "pending") {
      return pendingDuplicateState();
    }
    if (again) return { error: "Ese email ya está registrado." };
    return { error: "Ese dato ya está registrado." };
  }

  if (!created) return { error: "No se pudo crear el usuario" };

  return { ok: true, message: "Solicitud enviada. Un administrador tiene que aceptar tu cuenta antes de que puedas entrar." };
}

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const emailRaw = String(formData.get("email") ?? "").trim();
  const passwordRaw = String(formData.get("password") ?? "");

  if (!emailRaw) {
    return {
      error: "Falta el correo.",
      preservedEmail: "",
    };
  }
  if (!z.string().email().safeParse(emailRaw).success) {
    return {
      error: "Correo no válido.",
      preservedEmail: emailRaw,
    };
  }
  if (!passwordRaw) {
    return {
      error: "Falta la contraseña.",
      preservedEmail: emailRaw,
    };
  }

  const email = normalizeEmail(emailRaw);
  const user = await findUserByEmail(email);
  if (!user) {
    return {
      error: "No hay cuenta con ese correo.",
      preservedEmail: emailRaw,
    };
  }
  const ok = await verifyPassword(passwordRaw, user.passwordHash);
  if (!ok) {
    return {
      error: "Contraseña incorrecta.",
      preservedEmail: emailRaw,
      clearPassword: true,
    };
  }

  if (user.registrationStatus === "pending") {
    return {
      pendingDuplicate: true,
      error:
        "Ese correo ya está pendiente de aprobación. Esperá a que un administrador acepte la solicitud, o contactate con el desarrollador de la página en tecalediaz.com.",
      preservedEmail: emailRaw,
    };
  }

  const payload = await loadSessionPayloadForUserId(user.id);
  if (!payload) {
    return {
      error: "Cuenta sin rol válido. Contactá al administrador.",
      preservedEmail: emailRaw,
    };
  }
  const token = await signSession(payload);
  await setSessionCookie(token);
  revalidatePath("/");
  redirect(safeSessionNextPath(payload, formData.get("next")));
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  await clearAccountsGateCookie();
  revalidatePath("/");
  redirect("/login");
}
