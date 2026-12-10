import { getSession } from "@/lib/auth/session";
import { canAccessAlCalendario, canMutateAlCalendario } from "@/lib/auth/roles";

async function requireCalendarSession(mutate = false) {
  const s = await getSession();
  if (!s || !(mutate ? canMutateAlCalendario(s) : canAccessAlCalendario(s))) {
    return { error: "Sin permiso" as const, session: null };
  }
  return { error: null, session: s };
}

/** Agenda compartida del equipo de Comunicación. */
export async function requireCalendarView() {
  return requireCalendarSession();
}

/** Responsables de área no editan la agenda compartida. */
export async function requireCalendarMutate() {
  return requireCalendarSession(true);
}
