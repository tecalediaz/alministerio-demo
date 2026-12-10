import { areaMapUrls, parseCoordinate } from "../area-map";
import { validateStoredSedeHours } from "../sede-hours";
import { TRAMITE_SLUG_MAX } from "../site-tramites";

export const AREA_KINDS = ["Secretaría", "Subsecretaría", "Dirección general", "Consejo", "Coordinación", "Mesa de entrada"] as const;
export type AreaKind = (typeof AREA_KINDS)[number];
export const AREA_NEEDS = ["educacion", "alimentacion", "infancias", "discapacidad", "deporte", "trabajo", "territorio"] as const;
export type AreaNeed = (typeof AREA_NEEDS)[number];
export const AREA_NEED_LABEL: Record<AreaNeed, string> = {
  educacion: "Educación",
  alimentacion: "Alimentación",
  infancias: "Infancias",
  discapacidad: "Discapacidad",
  deporte: "Deporte",
  trabajo: "Trabajo",
  territorio: "Territorio",
};
export type AreaSuggestion = { slug: string; name: string; kind: AreaKind; need: AreaNeed };
export const AREA_SUGGESTIONS: readonly AreaSuggestion[] = [
  { slug: "deportes", name: "Secretaría de Deporte Comunitario", kind: "Secretaría", need: "deporte" },
  { slug: "discapacidad", name: "Consejo de Accesibilidad e Inclusión", kind: "Consejo", need: "discapacidad" },
  { slug: "economia-popular", name: "Dirección General de Economía Social", kind: "Dirección general", need: "trabajo" },
  { slug: "ninez", name: "Subsecretaría de Niñez y Familia", kind: "Subsecretaría", need: "infancias" },
  { slug: "alimentacion", name: "Coordinación de Alimentación Comunitaria", kind: "Coordinación", need: "alimentacion" },
  { slug: "atencion-sede", name: "Atención en sede", kind: "Mesa de entrada", need: "territorio" },
];

export type AreaOption = { slug: string; name: string };
export type AreaRecord = AreaOption & {
  id: string;
  kind: AreaKind;
  need: AreaNeed;
  summary: string;
  coverUrl: string | null;
  coverKey: string | null;
  accountId: string | null;
};
export type SedeRecord = {
  id: string;
  name: string;
  address: string;
  hours: string;
  latitude: number | null;
  longitude: number | null;
  sortOrder: number;
};
export type AreaDraft = { name: string; kind: string; need: string; summary: string; accountId: string; suggestionSlug: string };
export type SedeDraft = { id: string; name: string; address: string; hours: string; latitude: string; longitude: string };
export type ParsedSede = {
  id: string | null;
  name: string;
  address: string;
  hours: string;
  latitude: number | null;
  longitude: number | null;
  sortOrder: number;
};
export type ParsedArea = {
  name: string;
  kind: AreaKind;
  need: AreaNeed;
  summary: string;
  accountId: string | null;
  slug: string;
  sedes: ParsedSede[];
};
export type AreaFieldErrors = Record<string, string>;
export type AreaParseResult = { ok: true; value: ParsedArea } | { ok: false; error: string; errors: AreaFieldErrors };
export type AreaWriteState = { ok: true; id: string; slug: string } | { ok: false; error: string; errors?: AreaFieldErrors };

export type PublicSocialLink = { id: "instagram" | "facebook" | "x" | "tiktok"; label: string; href: string };
export type PublicSedeView = { name: string; address: string; hours: string; mapEmbed: string | null; mapOpen: string | null };
export type PublicAreaView = {
  slug: string;
  name: string;
  kind: AreaKind;
  need: AreaNeed;
  needLabel: string;
  summary: string | null;
  coverUrl: string | null;
  sedes: PublicSedeView[];
  social: PublicSocialLink[];
};

const COORD_PAIR_ERROR = "Completá latitud y longitud, o dejalas vacías.";
const SEDE_LIMIT_ERROR = "Solo se puede cargar una sede.";
const SLUG_TAKEN_ERROR = "Ese identificador ya está usado.";
const SUGGESTION_TAKEN_ERROR = "Esa sugerencia ya fue creada.";
const AREA_NAME_MAX = 160;
const AREA_SUMMARY_MAX = 2000;
const SEDE_NAME_MAX = 120;
const SEDE_ADDRESS_MAX = 300;
const SEDE_HOURS_MAX = 1000;

function setMaxLength(errors: AreaFieldErrors, field: string, value: string, max: number) {
  if (value.length > max) errors[field] = `Máximo ${max} caracteres.`;
}

const SOCIAL_PLATFORMS = {
  INSTAGRAM: { id: "instagram" as const, label: "Instagram" },
  FACEBOOK: { id: "facebook" as const, label: "Facebook" },
  X: { id: "x" as const, label: "X" },
  TIKTOK: { id: "tiktok" as const, label: "TikTok" },
};

function isAreaKind(value: string): value is AreaKind {
  return (AREA_KINDS as readonly string[]).includes(value);
}

function isAreaNeed(value: string): value is AreaNeed {
  return (AREA_NEEDS as readonly string[]).includes(value);
}

function suggestionForSlug(slug: string): AreaSuggestion | undefined {
  return AREA_SUGGESTIONS.find((item) => item.slug === slug);
}

export function slugifyAreaName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, TRAMITE_SLUG_MAX);
  return slug || "area";
}

export function allocateAreaSlug(name: string, taken: ReadonlySet<string>): string {
  const base = slugifyAreaName(name);
  if (!taken.has(base)) return base;
  let index = 2;
  while (true) {
    const suffix = `-${index}`;
    const trimmedBase = base.slice(0, TRAMITE_SLUG_MAX - suffix.length);
    const candidate = `${trimmedBase}${suffix}`;
    if (!taken.has(candidate)) return candidate;
    index += 1;
  }
}

function resolveSlug(
  draft: { name: string; suggestionSlug: string },
  options: { takenSlugs: ReadonlySet<string>; existingSlug?: string },
  errors: AreaFieldErrors,
): string | null {
  const existingSlug = options.existingSlug?.trim();
  if (existingSlug) return existingSlug;

  const suggestionSlug = draft.suggestionSlug.trim();
  const suggestion = suggestionSlug ? suggestionForSlug(suggestionSlug) : undefined;
  const slug = suggestion ? suggestion.slug : allocateAreaSlug(draft.name, options.takenSlugs);

  if (!slug) {
    errors.slug = SLUG_TAKEN_ERROR;
    return null;
  }

  const takenByOther = options.takenSlugs.has(slug) && options.existingSlug !== slug;
  if (takenByOther) {
    if (suggestion && suggestion.slug === slug) errors.suggestionSlug = SUGGESTION_TAKEN_ERROR;
    else errors.slug = SLUG_TAKEN_ERROR;
    return null;
  }

  return slug;
}

function parseSedeDrafts(sedes: SedeDraft[], errors: AreaFieldErrors): ParsedSede[] | null {
  const parsed: ParsedSede[] = [];
  let hasErrors = false;

  if (sedes.length > 1) {
    errors.sedes = SEDE_LIMIT_ERROR;
    return null;
  }

  sedes.forEach((sede, index) => {
    const name = sede.name.trim();
    const address = sede.address.trim();
    const hours = sede.hours.trim();
    const latitudeRaw = sede.latitude.trim();
    const longitudeRaw = sede.longitude.trim();
    const id = sede.id.trim() || null;

    setMaxLength(errors, `sedes.${index}.name`, name, SEDE_NAME_MAX);
    setMaxLength(errors, `sedes.${index}.address`, address, SEDE_ADDRESS_MAX);
    setMaxLength(errors, `sedes.${index}.hours`, hours, SEDE_HOURS_MAX);
    if (errors[`sedes.${index}.name`] || errors[`sedes.${index}.address`] || errors[`sedes.${index}.hours`]) {
      hasErrors = true;
    }

    if (!address) {
      errors[`sedes.${index}.address`] = "La dirección es obligatoria.";
      hasErrors = true;
    }

    if (hours) {
      const hoursError = validateStoredSedeHours(hours);
      if (hoursError) {
        errors[`sedes.${index}.hours`] = hoursError;
        hasErrors = true;
      }
    }

    const latitude = parseCoordinate(latitudeRaw);
    const longitude = parseCoordinate(longitudeRaw);
    const hasLatitude = latitudeRaw.length > 0;
    const hasLongitude = longitudeRaw.length > 0;

    if (!hasLatitude && !hasLongitude) {
      parsed.push({ id, name, address, hours, latitude: null, longitude: null, sortOrder: index + 1 });
      return;
    }

    if ((hasLatitude && !hasLongitude) || (!hasLatitude && hasLongitude) || latitude === null || longitude === null) {
      errors[`sedes.${index}.latitude`] = COORD_PAIR_ERROR;
      errors[`sedes.${index}.longitude`] = COORD_PAIR_ERROR;
      hasErrors = true;
      return;
    }

    parsed.push({ id, name, address, hours, latitude, longitude, sortOrder: index + 1 });
  });

  return hasErrors ? null : parsed;
}

export function parseAreaDraft(
  draft: AreaDraft,
  sedes: SedeDraft[],
  options: { takenSlugs: ReadonlySet<string>; existingSlug?: string; accountIds: ReadonlySet<string> },
): AreaParseResult {
  const errors: AreaFieldErrors = {};
  const name = draft.name.trim();
  const kind = draft.kind.trim();
  const need = draft.need.trim();
  const summary = draft.summary.trim();
  const accountIdRaw = draft.accountId.trim();
  const suggestionSlug = draft.suggestionSlug.trim();

  if (!name) errors.name = "El nombre es obligatorio.";
  else setMaxLength(errors, "name", name, AREA_NAME_MAX);
  setMaxLength(errors, "summary", summary, AREA_SUMMARY_MAX);
  if (!isAreaKind(kind)) errors.kind = "Elegí un tipo.";
  if (!isAreaNeed(need)) errors.need = "Elegí una necesidad.";

  const slug = resolveSlug({ name, suggestionSlug }, options, errors);

  let accountId: string | null = null;
  if (accountIdRaw) {
    if (!options.accountIds.has(accountIdRaw)) errors.accountId = "Esa cuenta no existe.";
    else accountId = accountIdRaw;
  }

  const parsedSedes = parseSedeDrafts(sedes, errors);

  if (Object.keys(errors).length > 0) {
    const firstError = Object.values(errors)[0] ?? "Revisá los datos del área.";
    return { ok: false, error: firstError, errors };
  }

  if (!slug || !parsedSedes || !isAreaKind(kind) || !isAreaNeed(need)) {
    return { ok: false, error: "Revisá los datos del área.", errors };
  }

  return {
    ok: true,
    value: {
      name,
      kind,
      need,
      summary,
      accountId,
      slug,
      sedes: parsedSedes,
    },
  };
}

export function canManageAreaCatalog(roleSlug: string): boolean {
  return roleSlug === "admin";
}

/** Lo que todavía depende del área. Los trámites incluyen los eliminados (su historial apunta al área). */
export type AreaDeleteCounts = { tramites: number; destacados: number; solicitudes: number; eventos: number };

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Un área con contenido, solicitudes o eventos no se elimina: el mensaje dice qué hay y dónde
 * moverlo o borrarlo. Las solicitudes recibidas se conservan siempre, así que la bloquean.
 */
export function areaDeleteDecision(counts: AreaDeleteCounts): { ok: true } | { ok: false; error: string } {
  const steps: string[] = [];
  if (counts.tramites > 0 || counts.destacados > 0) {
    const what = [
      counts.tramites > 0 ? plural(counts.tramites, "trámite (contando los eliminados)", "trámites (contando los eliminados)") : null,
      counts.destacados > 0 ? plural(counts.destacados, "destacado", "destacados") : null,
    ].filter(Boolean).join(" y ");
    steps.push(`Tiene ${what}: movelos a otra área o retiralos en Página Web.`);
  }
  if (counts.eventos > 0) {
    steps.push(`Tiene ${plural(counts.eventos, "evento", "eventos")} en la Agenda: pasalos a otra área o eliminalos.`);
  }
  if (counts.solicitudes > 0) {
    steps.push(`Recibió ${plural(counts.solicitudes, "solicitud", "solicitudes")} por el sitio, que se conservan: mientras existan, el área no se puede eliminar.`);
  }
  return steps.length ? { ok: false, error: `No se puede eliminar esta área. ${steps.join(" ")}` } : { ok: true };
}

export function remainingSuggestions(existingSlugs: ReadonlySet<string>): AreaSuggestion[] {
  return AREA_SUGGESTIONS.filter((item) => !existingSlugs.has(item.slug));
}

export function toPublicAreaView(
  area: {
    slug: string;
    name: string;
    kind: AreaKind;
    need: AreaNeed;
    summary: string;
    coverUrl: string | null;
  },
  sedes: {
    name: string;
    address: string;
    hours: string;
    latitude: number | null;
    longitude: number | null;
    sortOrder: number;
  }[],
  networks: { platform: string; profileUrl?: string | null }[],
): PublicAreaView {
  const summary = area.summary.trim();
  const publicSedes = [...sedes]
    .filter((sede) => sede.address.trim().length > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((sede) => {
      const latitude = sede.latitude;
      const longitude = sede.longitude;
      const maps =
        latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude)
          ? areaMapUrls(latitude, longitude)
          : null;
      return {
        name: sede.name.trim(),
        address: sede.address.trim(),
        hours: sede.hours.trim(),
        mapEmbed: maps?.embed ?? null,
        mapOpen: maps?.open ?? null,
      };
    });

  const social: PublicSocialLink[] = [];
  for (const network of networks) {
    const platform = SOCIAL_PLATFORMS[network.platform as keyof typeof SOCIAL_PLATFORMS];
    if (!platform) continue;
    const href = (network.profileUrl ?? "").trim();
    if (!href.startsWith("https://")) continue;
    social.push({ id: platform.id, label: platform.label, href });
  }

  return {
    slug: area.slug,
    name: area.name,
    kind: area.kind,
    need: area.need,
    needLabel: AREA_NEED_LABEL[area.need],
    summary: summary ? summary : null,
    coverUrl: area.coverUrl,
    sedes: publicSedes,
    social,
  };
}