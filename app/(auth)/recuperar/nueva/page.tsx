import Link from "next/link";
import { resetPasswordAction } from "@/app/actions/auth";
import { findValidPasswordReset, PasswordResetUnavailableError } from "@/lib/auth/password-reset";
import { isWellFormedResetToken } from "@/lib/auth/password-reset-token";
import { ResetForm } from "./reset-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nueva contraseña", referrer: "no-referrer" };

type LinkState = "valid" | "expired" | "unavailable";

/** Solo lee el enlace: no lo consume. Se usa al guardar la contraseña nueva. */
async function linkState(token: unknown): Promise<LinkState> {
  if (!isWellFormedResetToken(token)) return "expired";
  try {
    return (await findValidPasswordReset(token)) ? "valid" : "expired";
  } catch (error) {
    if (error instanceof PasswordResetUnavailableError) return "unavailable";
    throw error;
  }
}

export default async function NewPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const state = await linkState(token);

  if (state !== "valid") {
    return (
      <div role="status">
        <h1 className="text-lg font-semibold text-[var(--foreground)]">
          {state === "expired" ? "El enlace ya no sirve" : "Recuperación no disponible"}
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--muted)]">
          {state === "expired"
            ? "Venció o ya se usó. Los enlaces duran 1 hora y sirven una sola vez. Pedí uno nuevo."
            : "La recuperación de contraseña todavía no está habilitada en la base de datos. Avisale a Administración."}
        </p>
        {state === "expired" ? (
          <Link href="/recuperar" className="btn btn-primary mt-4 w-full">
            Pedir otro enlace
          </Link>
        ) : null}
        <Link href="/login" className="btn btn-secondary mt-2 w-full">
          Volver a ingresar
        </Link>
      </div>
    );
  }

  return <ResetForm action={resetPasswordAction} token={token as string} />;
}
