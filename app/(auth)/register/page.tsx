import { registerAction } from "@/app/actions/auth";
import { RegisterForm } from "./register-form";

export default function RegisterPage() {
  return (
    <div>
      <h1 className="text-lg font-semibold tracking-tight">Registro</h1>
      <p className="mt-1 text-sm text-[var(--muted)]">
        Pedí una cuenta. Un administrador la revisa antes de activarla.
      </p>
      <div className="mt-5">
        <RegisterForm action={registerAction} />
      </div>
    </div>
  );
}
