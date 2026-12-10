"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, PASSWORD_MIN_LENGTH, verifyPasswordOrDummy } from "@/lib/auth/password";
import { loadSessionPayloadForUserId } from "@/lib/auth/load-session-payload";
import {
  clearSessionCookie,
  getSession,
  setSessionCookie,
  signSession,
} from "@/lib/auth/session";
import { clearAccountsGateCookie } from "@/lib/auth/accounts-gate";
import { parseArPhoneE164 } from "@/lib/phone-ar";
import { normalizeDisplayName } from "@/lib/display-name";
import { safeSessionNextPath } from "@/lib/auth/route-access";
import { isDemoMode } from "@/lib/demo/mode";
import { clearAuthAttempts, reserveAuthAttempt } from "@/lib/auth/rate-limit";
import { clientIpFromHeaders, emailLimitKey, ipLimitKey } from "@/lib/auth/rate-limit-keys";
import { accountEmailAppUrl, passwordResetEmailConfigured, sendPasswordResetEmail } from "@/lib/auth/account-emails";
import {
  consumePasswordReset,
  createPasswordResetToken,
  PasswordResetUnavailableError,
  passwordResetStoreReady,
} from "@/lib/auth/password-reset";
import { buildResetUrl, isWellFormedResetToken } from "@/lib/auth/password-reset-token";
import { PENDING_APPROVAL_MESSAGE } from "@/lib/auth/auth-messages";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(PASSWORD_MIN_LENGTH, `Mínimo ${PASSWORD_MIN_LENGTH} caracteres`),
  displayName: z.string().max(120).optional(),
  phoneLocal: z.string().optional(),
});

export type ActionState = {
  error?: string;
  ok?: boolean;
  /** Mensaje de éxito (p. ej. registro pendiente de aprobación). */
  message?: string;
  /** Cuenta con solicitud pendiente: el form muestra el aviso. */
  pendingDuplicate?: boolean;
  /** Para el login: rellenar de nuevo el correo tras un error. */
  preservedEmail?: string;
  /** Solo login: vaciar el campo contraseña (p. ej. clave incorrecta). */
  clearPassword?: boolean;
  /** Recuperar contraseña: el enlace venció o ya se usó. */
  expired?: boolean;
};

const INVALID_LOGIN = "Correo o contraseña incorrectos.";
const TOO_MANY_LOGINS = "Demasiados intentos. Esperá 15 minutos y probá de nuevo.";
const RESET_SENT =
  "Si hay una cuenta con ese correo, te mandamos un enlace para elegir una contraseña nueva. Vence en 1 hora. Revisá también el correo no deseado.";
const RESET_EXPIRED = "El enlace venció o ya se usó. Pedí uno nuevo.";

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

async function findUserByEmail(email: string) {
  const db = getDb();
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      passwordHash: users.passwordHash,
      registrationStatus: users.registrationStatus,
    })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);
  return row ?? null;
}

async function requestIp(): Promise<string> {
  return clientIpFromHeaders(await headers());
}

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; cause?: { code?: string } };
  return e.code === "23505" || e.cause?.code === "23505";
}

/**
 * Registro sin enumeración: si el correo o el celular ya existen, la respuesta es
 * la misma que con una solicitud nueva (no se crea nada). La pantalla de éxito
 * recuerda que, si ya había una cuenta, se entra con la contraseña o se recupera.
 */
const REGISTER_DONE: ActionState = {
  ok: true,
  message: "Solicitud enviada. Un administrador tiene que aceptar tu cuenta antes de que puedas entrar.",
};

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

  if (!(await reserveAuthAttempt("registerIp", ipLimitKey("register", await requestIp())))) {
    return { error: "Hiciste demasiadas solicitudes. Probá de nuevo en una hora." };
  }

  // Siempre se calcula el hash: un correo existente no responde más rápido.
  const passwordHash = await hashPassword(password);
  const db = getDb();

  const existing = await findUserByEmail(email);
  if (existing) return REGISTER_DONE;

  const taken = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
  if (taken.length > 0) return REGISTER_DONE;

  try {
    const [row] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        displayName: normalizeDisplayName(displayName),
        phone,
        appRole: "general",
        registrationStatus: "pending",
      })
      .returning({ id: users.id });
    if (!row) return { error: "No se pudo crear el usuario" };
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    return REGISTER_DONE;
  }

  return REGISTER_DONE;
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
  const emailKey = emailLimitKey("login", email);
  const [ipAllowed, emailAllowed] = [
    await reserveAuthAttempt("loginIp", ipLimitKey("login", await requestIp())),
    await reserveAuthAttempt("loginEmail", emailKey),
  ];
  if (!ipAllowed || !emailAllowed) {
    return { error: TOO_MANY_LOGINS, preservedEmail: emailRaw, clearPassword: true };
  }

  const user = await findUserByEmail(email);
  // Sin usuario se compara igual contra un hash falso: mismo mensaje y mismo tiempo.
  const ok = await verifyPasswordOrDummy(passwordRaw, user?.passwordHash);
  if (!user || !ok) {
    return {
      error: INVALID_LOGIN,
      preservedEmail: emailRaw,
      clearPassword: true,
    };
  }

  await clearAuthAttempts(emailKey);

  if (user.registrationStatus === "pending") {
    return {
      pendingDuplicate: true,
      error: PENDING_APPROVAL_MESSAGE,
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

/** Cierra la sesión solo en este navegador. Las demás siguen abiertas. */
export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  await clearAccountsGateCookie();
  revalidatePath("/");
  redirect("/login");
}

/** Sube la versión de acceso: todas las sesiones de la cuenta (incluida esta) se cierran. */
export async function signOutEverywhereAction(): Promise<{ error?: string }> {
  const session = await getSession();
  // En la demo todos comparten los mismos perfiles: no se cierra la sesión de los demás.
  if (session && !isDemoMode()) {
    try {
      await getDb()
        .update(users)
        .set({ accessVersion: sql`${users.accessVersion} + 1`, updatedAt: new Date() })
        .where(eq(users.id, session.sub));
    } catch {
      return { error: "No se pudieron cerrar las sesiones. Probá de nuevo." };
    }
  }
  await clearSessionCookie();
  await clearAccountsGateCookie();
  revalidatePath("/");
  redirect("/login?aviso=sesiones-cerradas");
}

/**
 * Pide el enlace de recuperación. La respuesta es la misma exista o no el correo;
 * el token y el envío se hacen después de responder para que tampoco se note en el tiempo.
 */
export async function requestPasswordResetAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (isDemoMode()) return { error: "La recuperación de contraseña está desactivada en la demo." };
  const emailRaw = String(formData.get("email") ?? "").trim();
  if (!z.string().email().safeParse(emailRaw).success) {
    return { error: emailRaw ? "Correo no válido." : "Falta el correo.", preservedEmail: emailRaw };
  }
  if (!passwordResetEmailConfigured()) {
    return { error: "La recuperación por correo todavía no está configurada. Avisale a Administración.", preservedEmail: emailRaw };
  }
  if (!(await passwordResetStoreReady())) {
    return { error: "La recuperación de contraseña todavía no está habilitada en la base de datos. Avisale a Administración.", preservedEmail: emailRaw };
  }
  if (!(await reserveAuthAttempt("resetIp", ipLimitKey("reset", await requestIp())))) {
    return { error: "Hiciste demasiados pedidos. Probá de nuevo en una hora.", preservedEmail: emailRaw };
  }

  const email = normalizeEmail(emailRaw);
  // Pasado el límite por correo se responde igual, sin mandar otro enlace.
  const emailAllowed = await reserveAuthAttempt("resetEmail", emailLimitKey("reset", email));
  const user = await findUserByEmail(email);
  if (user && emailAllowed) {
    after(async () => {
      try {
        const token = await createPasswordResetToken(user.id);
        await sendPasswordResetEmail(user.email, user.displayName, buildResetUrl(accountEmailAppUrl(), token));
      } catch (error) {
        console.error("No se pudo enviar el enlace de recuperación", error instanceof Error ? error.message.slice(0, 200) : "Error");
      }
    });
  }
  return { ok: true, message: RESET_SENT };
}

/** Cambia la contraseña con un enlace vigente. Cierra todas las sesiones de la cuenta. */
export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (isDemoMode()) return { error: "El cambio de contraseña está desactivado en la demo." };
  const token = formData.get("token");
  if (!isWellFormedResetToken(token)) return { error: RESET_EXPIRED, expired: true };
  const password = String(formData.get("password") ?? "");
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { error: `Mínimo ${PASSWORD_MIN_LENGTH} caracteres.` };
  }

  let consumed: { userId: string } | null;
  try {
    consumed = await consumePasswordReset(token, await hashPassword(password));
  } catch (error) {
    if (error instanceof PasswordResetUnavailableError) {
      return { error: "La recuperación de contraseña todavía no está habilitada en la base de datos. Avisale a Administración." };
    }
    return { error: "No se pudo cambiar la contraseña. Probá de nuevo." };
  }
  if (!consumed) return { error: RESET_EXPIRED, expired: true };

  await clearSessionCookie();
  await clearAccountsGateCookie();
  revalidatePath("/");
  redirect("/login?aviso=contrasena-cambiada");
}
