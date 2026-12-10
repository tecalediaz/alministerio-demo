/**
 * Catálogo único de permisos (claves estables). La BD y la UI solo asignan estas claves.
 */
export const PERMISSION_CATALOG = [
  {
    key: "route.home",
    labelEs: "Inicio",
    descriptionEs: "Acceso al panel principal (/).",
    category: "Navegación",
  },
  {
    key: "route.settings",
    labelEs: "Configuración",
    descriptionEs: "Perfil y apariencia en el modal de configuración.",
    category: "Navegación",
  },
  {
    key: "route.al_calendario",
    labelEs: "AlCalendario",
    descriptionEs:
      "Acceso a la agenda compartida del equipo.",
    category: "Desarrollo",
  },
  {
    key: "route.gestiones",
    labelEs: "Destacados",
    descriptionEs:
      "Crear destacados para la página oficial.",
    category: "Sitio web",
  },
  { key: "route.tramites", labelEs: "Trámites", descriptionEs: "Gestionar formularios del sitio según perfil y capacitación.", category: "Sitio web" },
  { key: "route.acreditacion", labelEs: "Programas", descriptionEs: "Administrar acreditaciones de pago.", category: "Sitio web" },
  { key: "route.areas", labelEs: "Áreas", descriptionEs: "Consultar las solicitudes de las áreas asignadas.", category: "Navegación" },
  {
    key: "areas.manage",
    labelEs: "Áreas",
    descriptionEs: "Crear, editar y eliminar las áreas del sitio.",
    category: "Sitio web",
  },
  {
    key: "route.accounts",
    labelEs: "Cuentas (documentación)",
    descriptionEs: "Listado y fichas /accounts (excepto rutas restringidas).",
    category: "Redes",
  },
  {
    key: "route.messages",
    labelEs: "Mensajes",
    descriptionEs: "Consultas de redes derivadas a funcionarios por WhatsApp.",
    category: "Redes",
  },
  {
    key: "meta.connect",
    labelEs: "Mensajes: conexión con Meta",
    descriptionEs: "Conectar las Páginas de Facebook e Instagram a Mensajes.",
    category: "Redes",
  },
  {
    key: "route.difusion",
    labelEs: "Difusión",
    descriptionEs: "Armar mensajes de difusión para WhatsApp en /difusion.",
    category: "Redes",
  },
  {
    key: "route.accounts_tabla",
    labelEs: "Cuentas: vista tabular",
    descriptionEs: "Credenciales en /accounts/tabla.",
    category: "Redes",
  },
  {
    key: "route.accounts_new",
    labelEs: "Cuentas: crear documentación",
    descriptionEs: "Alta de cuentas en /accounts/new (solo admin por defecto).",
    category: "Redes",
  },
  {
    key: "route.users",
    labelEs: "Usuarios",
    descriptionEs: "Administración de usuarios /users.",
    category: "Administración",
  },
  {
    key: "calendario.mutate",
    labelEs: "AlCalendario: editar",
    descriptionEs: "Crear, editar y borrar eventos de la agenda, también con IA. Sin este permiso la agenda es solo de consulta.",
    category: "Desarrollo",
  },
  {
    key: "accounts.manage_docs",
    labelEs: "Cuentas: gestionar documentación",
    descriptionEs: "Crear cuentas y editar documentación extendida.",
    category: "Redes",
  },
  {
    key: "accounts.social_manage",
    labelEs: "Cuentas: operaciones Redes",
    descriptionEs: "Gestionar cuentas de redes (área documentación).",
    category: "Redes",
  },
  {
    key: "users.manage",
    labelEs: "Usuarios: asignar roles y aprobar",
    descriptionEs: "Aceptar o rechazar altas, baja de usuarios y asignación de rol.",
    category: "Administración",
  },
] as const;

export type PermissionKey = (typeof PERMISSION_CATALOG)[number]["key"];

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_CATALOG.map(
  (p) => p.key,
);

/**
 * Versión lógica del mapa de permisos (código). Subir al cambiar
 * `SEED_ROLE_PERMISSIONS` para forzar re-login.
 */
export const APP_PERMISSIONS_EPOCH = 20;

export const APP_ROLE_OPTIONS = [
  { slug: "admin" as const, name: "Administrador" },
  { slug: "general" as const, name: "Comunicación" },
  { slug: "redes_sistemas" as const, name: "Redes y sistemas" },
  { slug: "area" as const, name: "Responsable de área" },
] as const;

export type AppUserRoleSlug = (typeof APP_ROLE_OPTIONS)[number]["slug"];

/** Los roles desconocidos no reciben permisos de otro perfil. */
export function normalizeAppRole(raw: string): AppUserRoleSlug | null {
  return APP_ROLE_OPTIONS.find((role) => role.slug === raw)?.slug ?? null;
}

export function displayNameForAppRole(slug: string): string {
  return (
    APP_ROLE_OPTIONS.find((o) => o.slug === (slug as AppUserRoleSlug))?.name ??
    slug
  );
}

/** Slugs de roles de aplicación. */
export const SYSTEM_ROLE_SLUGS = {
  admin: "admin",
  general: "general",
  redes_sistemas: "redes_sistemas",
  area: "area",
} as const;

/** Identificadores estables de los perfiles incluidos en la sesión. */
export const SYSTEM_ROLE_IDS = {
  admin: "11111111-1111-4111-8111-111111111111",
  general: "33333333-3333-4333-8333-333333333333",
  area: "44444444-4444-4444-8444-444444444444",
  redes_sistemas: "55555555-5555-4555-8555-555555555555",
} as const;

/**
 * Permisos por rol.
 * - admin: todo (incluye Desarrollo: AlCalendario, etc.)
 * - general: Comunicación: Inicio, Calendario y consulta de áreas asignadas.
 * - redes_sistemas: herramientas operativas. Áreas y Página Web quedan en Administración.
 * - area: bandejas propias; la capacitación agrega gestión por asignación.
 */
export const SEED_ROLE_PERMISSIONS: Record<
  (typeof SYSTEM_ROLE_SLUGS)[keyof typeof SYSTEM_ROLE_SLUGS],
  PermissionKey[]
> = {
  admin: [...ALL_PERMISSION_KEYS],
  general: ["route.home", "route.settings", "route.al_calendario", "route.areas"],
  redes_sistemas: ALL_PERMISSION_KEYS.filter(
    (key) => key !== "route.users" && key !== "users.manage" && key !== "areas.manage" && key !== "meta.connect",
  ),
  area: ["route.home", "route.settings", "route.al_calendario", "calendario.mutate", "route.areas"],
};
