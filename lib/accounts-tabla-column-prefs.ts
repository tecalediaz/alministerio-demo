/**
 * Preferencias de la vista tabular de cuentas (columnas + modo edición), por usuario.
 */

export type TablaTableId =
  | "cuentas"
  | "redes"
  | "datos"
  | "equipo"
  | "contactos";

export const TABLA_COLUMN_OPTIONS: Record<
  TablaTableId,
  { id: string; label: string; required?: boolean }[]
> = {
  cuentas: [
    { id: "email", label: "Correo" },
    { id: "networks", label: "Plataformas" },
    { id: "updated", label: "Actualizado" },
  ],
  redes: [
    { id: "platform", label: "Plataforma" },
    { id: "username", label: "Usuario" },
    { id: "password", label: "Contraseña" },
    { id: "profile", label: "Perfil" },
    { id: "notes", label: "Notas" },
  ],
  datos: [{ id: "label", label: "Etiquetas", required: true }],
  equipo: [
    { id: "role", label: "Rol" },
    { id: "name", label: "Nombre" },
    { id: "email", label: "Correo" },
    { id: "phone", label: "Teléfono" },
  ],
  contactos: [
    { id: "heading", label: "Título / ámbito" },
    { id: "terms", label: "Términos", required: true },
    { id: "sensitiveGuidelines", label: "Temas sensibles / no publicar" },
  ],
};

/** Mapa de columnas por tabla + opcional modo edición guardado en servidor. */
export type PrefsState = Partial<Record<TablaTableId, Record<string, boolean>>> & {
  editMode?: boolean;
};

const TABLE_IDS = Object.keys(TABLA_COLUMN_OPTIONS) as TablaTableId[];

const REDES_COL_IDS = ["platform", "username", "password", "profile", "notes"] as const;

/** Migra prefs viejas (redesLg / redesMd) a una sola tabla `redes`. */
function legacyRedesFromLgMd(src: Record<string, unknown>): Record<string, boolean> | undefined {
  const lg = src.redesLg;
  const md = src.redesMd;
  if (
    (lg == null || typeof lg !== "object" || Array.isArray(lg)) &&
    (md == null || typeof md !== "object" || Array.isArray(md))
  ) {
    return undefined;
  }
  const redes: Record<string, boolean> = {};
  for (const id of REDES_COL_IDS) {
    const lH =
      lg && typeof lg === "object" && !Array.isArray(lg) && (lg as Record<string, boolean>)[id] === false;
    const mH =
      md && typeof md === "object" && !Array.isArray(md) && (md as Record<string, boolean>)[id] === false;
    if (lH || mH) redes[id] = false;
  }
  return Object.keys(redes).length > 0 ? redes : undefined;
}

function parseTableBlock(
  tid: TablaTableId,
  block: unknown,
): Record<string, boolean> | undefined {
  if (block == null || typeof block !== "object" || Array.isArray(block)) return undefined;
  const allowed = new Set(TABLA_COLUMN_OPTIONS[tid].map((c) => c.id));
  const tp: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(block as Record<string, unknown>)) {
    if (allowed.has(k) && v === false) tp[k] = false;
  }
  return Object.keys(tp).length > 0 ? tp : undefined;
}

function mergeRedesPrefs(
  a: Record<string, boolean> | undefined,
  b: Record<string, boolean> | undefined,
): Record<string, boolean> | undefined {
  if (!a && !b) return undefined;
  const out: Record<string, boolean> = { ...a, ...b };
  for (const id of REDES_COL_IDS) {
    if (a?.[id] === false || b?.[id] === false) out[id] = false;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Limpia y valida lo que viene de DB o del cliente antes de guardar. */
export function sanitizeAccountsTablaColumnPrefs(raw: unknown): PrefsState {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const src = raw as Record<string, unknown>;
  const out: PrefsState = {};

  if (typeof src.editMode === "boolean" && src.editMode) {
    out.editMode = true;
  }

  const legacyRedes = legacyRedesFromLgMd(src);
  const redesFromSrc = parseTableBlock("redes", src.redes);
  const redesMerged = mergeRedesPrefs(legacyRedes, redesFromSrc);
  if (redesMerged) out.redes = redesMerged;

  for (const tid of TABLE_IDS) {
    if (tid === "redes") continue;
    const parsed = parseTableBlock(tid, src[tid]);
    if (parsed) out[tid] = parsed;
  }

  return out;
}
