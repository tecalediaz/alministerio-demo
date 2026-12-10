import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { DemoLogin } from "@/components/demo/demo-login";
import { isDemoMode } from "@/lib/demo/mode";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div>
      {isDemoMode() ? <DemoLogin /> : null}
      {isDemoMode() ? null : (
        <>
          <h1 className="text-lg font-semibold tracking-tight">Iniciar sesión</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Entrá con el email y la contraseña de tu cuenta.
          </p>
          <div className="mt-5">
            <LoginForm action={loginAction} nextPath={next} />
          </div>
          <p className="mt-5 text-center text-sm text-[var(--muted)]">
            ¿Primera vez?{" "}
            <Link
              href="/register"
              className="font-medium text-[var(--accent)] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              Solicitar acceso
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
