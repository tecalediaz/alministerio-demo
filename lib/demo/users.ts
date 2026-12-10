import { isDemoMode } from "./mode";

/** Usuarios de prueba del modo demo. Personas inventadas; no tienen contraseña utilizable. */
export const DEMO_USERS = [
  {
    key: "admin",
    id: "d0000000-0000-4000-8000-000000000001",
    email: "admin@demo.example",
    displayName: "Lucía Ferreyra",
    appRole: "admin",
    label: "Administración",
    hint: "Ve y edita todo el panel.",
  },
  {
    key: "redes",
    id: "d0000000-0000-4000-8000-000000000002",
    email: "redes@demo.example",
    displayName: "Tomás Quiroga",
    appRole: "redes_sistemas",
    label: "Redes y sistemas",
    hint: "Maneja cuentas, mensajes y difusión.",
  },
  {
    key: "area",
    id: "d0000000-0000-4000-8000-000000000003",
    email: "area@demo.example",
    displayName: "Marina Sosa",
    appRole: "area",
    label: "Responsable de área",
    hint: "Ve el resumen de su área y su agenda.",
  },
  {
    key: "comunicacion",
    id: "d0000000-0000-4000-8000-000000000004",
    email: "comunicacion@demo.example",
    displayName: "Bruno Aguirre",
    appRole: "general",
    label: "Comunicación",
    hint: "Consulta la agenda del equipo.",
  },
] as const;

/** Los perfiles de prueba no se pueden borrar ni cambiar de rol: los usan todos los visitantes. */
export function isDemoUser(userId: string): boolean {
  return isDemoMode() && DEMO_USERS.some((user) => user.id === userId);
}

export const DEMO_USER_LOCKED = "Los perfiles de prueba de la demo no se pueden modificar.";

export type DemoUserKey = (typeof DEMO_USERS)[number]["key"];
