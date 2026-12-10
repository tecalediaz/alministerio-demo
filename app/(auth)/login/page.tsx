import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { DemoLogin } from "@/components/demo/demo-login";
import { loginNoticeFor } from "@/lib/auth/auth-messages";
import { isDemoMode } from "@/lib/demo/mode";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; aviso?: string }> }) {
  const { next, aviso } = await searchParams;
  const notice = loginNoticeFor(aviso);
  // En la demo no hay contraseñas: se entra con un clic eligiendo un perfil de prueba.
  if (isDemoMode()) return <DemoLogin />;
  return (
    <>
      <h1 className="text-lg font-semibold text-[var(--foreground)]">Iniciar sesión</h1>
      <p className="mt-0.5 text-[13px] text-[var(--muted)]">
        Entrá con el email y la contraseña de tu cuenta.
      </p>
      {notice ? (
        <p role="status" className="banner banner-success mt-4">
          {notice}
        </p>
      ) : null}
      <div className="mt-4">
        <LoginForm action={loginAction} nextPath={next} />
      </div>
      <p className="mt-4 text-center text-[13px] text-[var(--muted)]">
        ¿Primera vez?{" "}
        <Link
          href="/register"
          className="rounded-sm font-medium text-[var(--accent-text)] underline-offset-2 hover:underline"
        >
          Solicitar acceso
        </Link>
      </p>
    </>
  );
}
