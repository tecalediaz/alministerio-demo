import { demoLoginAction } from "@/app/actions/demo";
import { DEMO_USERS } from "@/lib/demo/users";

/** Acceso de un clic con usuarios de prueba. Solo se renderiza en modo demo. */
export function DemoLogin() {
  return (
    <form action={demoLoginAction}>
      <p className="text-sm font-medium">Entrá a la demo con un perfil de prueba</p>
      <div className="mt-3 grid gap-2">
        {DEMO_USERS.map((user) => (
          <button
            key={user.key}
            type="submit"
            name="user"
            value={user.key}
            className="rounded-lg border border-[var(--border)] px-3 py-2 text-left outline-none transition-colors hover:bg-[var(--accent)]/10 focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <span className="block text-sm font-medium">{user.label}</span>
            <span className="block text-xs text-[var(--muted)]">{user.hint}</span>
          </button>
        ))}
      </div>
    </form>
  );
}
