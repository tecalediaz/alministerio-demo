import { demoLoginAction } from "@/app/actions/demo";
import { DEMO_USERS } from "@/lib/demo/users";

/** Acceso de un clic con usuarios de prueba. Solo se renderiza en modo demo. */
export function DemoLogin() {
  return (
    <form action={demoLoginAction}>
      <h1 className="text-lg font-semibold text-[var(--foreground)]">Entrá a la demo</h1>
      <p className="mt-0.5 text-[13px] text-[var(--muted)]">
        Elegí un perfil de prueba. Cada uno ve el panel como lo vería esa persona.
      </p>
      <div className="mt-4 grid gap-2">
        {DEMO_USERS.map((user) => (
          <button
            key={user.key}
            type="submit"
            name="user"
            value={user.key}
            className="rounded-md border border-[var(--border)] bg-[var(--card)] px-3 py-2.5 text-left outline-none transition-colors hover:border-[var(--accent)] hover:bg-[var(--muted-bg)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <span className="block text-sm font-medium text-[var(--foreground)]">{user.label}</span>
            <span className="block text-[13px] text-[var(--muted)]">{user.hint}</span>
          </button>
        ))}
      </div>
    </form>
  );
}
