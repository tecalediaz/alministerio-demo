import type { EmailContent } from "@/lib/email";
import { buildEmail } from "@/lib/email-layout";

/** Sin nombre visible, el saludo usa el correo. */
function greetingName(displayName: string | null | undefined, email: string): string {
  return displayName?.trim() || email;
}

/** "Recuperar contraseña": enlace de un solo uso que vence en 1 hora. */
export function buildPasswordResetEmail(to: string, displayName: string | null | undefined, resetUrl: string): EmailContent {
  return buildEmail("Restablecé tu contraseña de AlMinisterio", [
    { kind: "p", text: `Hola, ${greetingName(displayName, to)}.` },
    { kind: "p", text: "Pediste cambiar tu contraseña. El enlace sirve una sola vez y vence en 1 hora." },
    { kind: "button", label: "Poner una contraseña nueva", url: resetUrl },
    { kind: "note", text: "Si no lo pediste, ignorá este correo: tu contraseña no cambia." },
  ]);
}

/** "Cuenta aprobada": enlace al ingreso del panel. */
export function buildAccountApprovedEmail(to: string, displayName: string | null | undefined, appUrl: string): EmailContent {
  return buildEmail("Tu cuenta de AlMinisterio está aprobada", [
    { kind: "p", text: `Hola, ${greetingName(displayName, to)}.` },
    { kind: "p", text: "Administración aprobó tu cuenta. Ya podés entrar con tu correo y tu contraseña." },
    { kind: "button", label: "Entrar a AlMinisterio", url: new URL("/login", appUrl).toString() },
  ]);
}
