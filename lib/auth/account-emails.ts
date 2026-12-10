import "server-only";
import { emailConfigured, getEmailConfig, sendEmail } from "@/lib/email";
import { buildAccountApprovedEmail, buildPasswordResetEmail } from "./account-email-payloads";

/** Sin Resend configurado, la recuperación por correo no puede andar. */
export function passwordResetEmailConfigured(): boolean {
  return emailConfigured();
}

export async function sendPasswordResetEmail(to: string, displayName: string | null, resetUrl: string): Promise<void> {
  const config = getEmailConfig();
  await sendEmail({ ...buildPasswordResetEmail(to, displayName, resetUrl), to }, config);
}

/** Devuelve false si no se pudo avisar (falta configuración o Resend falló). Nunca lanza. */
export async function sendAccountApprovedEmail(to: string, displayName: string | null): Promise<boolean> {
  try {
    const config = getEmailConfig();
    await sendEmail({ ...buildAccountApprovedEmail(to, displayName, config.appUrl), to }, config);
    return true;
  } catch (error) {
    console.error("No se pudo avisar el alta por correo", error instanceof Error ? error.message.slice(0, 200) : "Error");
    return false;
  }
}

/** URL pública estable del panel para armar enlaces de correo. */
export function accountEmailAppUrl(): string {
  return getEmailConfig().appUrl;
}
