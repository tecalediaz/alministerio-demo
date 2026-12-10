import { CARD_IMAGE_MAX_BYTES } from "./card-image";

export const TRAMITE_TITLE_MAX = 160;
export const TRAMITE_COPY_MAX = 2000;
export const TRAMITE_SLUG_MAX = 80;
export const TRAMITE_IMAGE_MAX_BYTES = CARD_IMAGE_MAX_BYTES;
export const TRAMITE_IMAGE_WIDTH = 1080;
export const TRAMITE_IMAGE_HEIGHT = 1440;

export const TRAMITE_FORM_FIELD_TYPES = [
  "text",
  "email",
  "tel",
  "dni",
  "select",
  "textarea",
  "number",
  "radio",
  "checkbox",
] as const;
export const TRAMITE_RESERVED_FIELD_NAMES = ["slug", "idempotency_key", "website"] as const;

export type TramiteFormFieldType = (typeof TRAMITE_FORM_FIELD_TYPES)[number];

export const TRAMITE_FORM_FIELD_LABELS: Record<TramiteFormFieldType, string> = {
  text: "Respuesta corta",
  email: "Correo electrónico",
  tel: "Teléfono",
  dni: "DNI",
  select: "Lista",
  textarea: "Respuesta larga",
  number: "Número",
  radio: "Selección única",
  checkbox: "Selección múltiple",
};

export type SiteTramiteFormField = {
  id: string;
  name: string;
  type: TramiteFormFieldType;
  label: string;
  required: boolean;
  maxLength?: number;
  placeholder?: string;
  options?: { value: string; label: string }[];
};

/** Área por defecto: trámite de todo el ministerio, no de una secretaría. */
export const SITE_AREA_GENERAL_SLUG = "general";

/**
 * Need que entiende el sitio público. El sitio no tiene `need: general`;
 * un trámite ministerial cae en atención en sede / territorio (como Acreditación).
 */
export const SITE_AREA_GENERAL_NEED = "territorio" as const;

/** Áreas del sitio oficial. El `need` se deriva del área. */
export const SITE_AREA_OPTIONS = [
  { slug: SITE_AREA_GENERAL_SLUG, name: "Todo el ministerio", need: SITE_AREA_GENERAL_NEED },
  { slug: "deportes", name: "Secretaría de Deporte Comunitario", need: "deporte" },
  { slug: "discapacidad", name: "Consejo de Accesibilidad e Inclusión", need: "discapacidad" },
  { slug: "economia-popular", name: "Dirección General de Economía Social", need: "trabajo" },
  { slug: "ninez", name: "Subsecretaría de Niñez y Familia", need: "infancias" },
  { slug: "alimentacion", name: "Coordinación de Alimentación Comunitaria", need: "alimentacion" },
  { slug: "atencion-sede", name: "Atención en sede", need: "territorio" },
] as const;

export type SiteAreaSlug = (typeof SITE_AREA_OPTIONS)[number]["slug"];

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function areaBySlug(slug: string) {
  const key = slug.trim() || SITE_AREA_GENERAL_SLUG;
  return SITE_AREA_OPTIONS.find((area) => area.slug === key);
}

/** Need copied onto a trámite or programa at save time. Later edits of the area do not rewrite stored rows. */
export function copiedAreaNeed(areas: readonly { slug: string; need: string }[], slug: string): string | null {
  return areas.find((area) => area.slug === slug)?.need ?? null;
}

export function slugifyTramite(value: string): string {
  const slug = value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, TRAMITE_SLUG_MAX);
  return slug || "tramite";
}

export function siteTramiteR2Key(id: string, imageVersion?: string): string {
  if (imageVersion && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(imageVersion)) throw new Error("Versión de imagen inválida.");
  return `site-tramites/${id}${imageVersion ? `/${imageVersion}` : ""}`;
}

export function appPublicOrigin(): string {
  const fromEnv = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_PUBLIC_URL ||
    ""
  )
    .trim()
    .replace(/\/$/, "");
  if (fromEnv) return fromEnv.startsWith("http") ? fromEnv : `https://${fromEnv}`;

  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) {
    return production.startsWith("http") ? production : `https://${production}`;
  }

  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) {
    return vercel.startsWith("http") ? vercel : `https://${vercel}`;
  }

  return "http://localhost:3000";
}

export function siteTramiteImagePublicUrl(
  id: string,
  versionMs: number | string,
  originOverride?: string,
): string {
  const r2 = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "");
  if (r2) return `${r2}/${siteTramiteR2Key(id, typeof versionMs === "string" ? versionMs : undefined)}?v=${versionMs}`;
  const origin = (originOverride || appPublicOrigin()).replace(/\/$/, "");
  return `${origin}/api/public/tramites/${id}/image?v=${versionMs}`;
}

export function isAllowedTramiteImageType(mimeType: string): boolean {
  return ALLOWED_IMAGE_TYPES.has(mimeType);
}

export function isTramiteFormFieldType(
  value: string,
): value is TramiteFormFieldType {
  return (TRAMITE_FORM_FIELD_TYPES as readonly string[]).includes(value);
}

/** Campos con opciones configurables. */
export function tramiteFormFieldNeedsOptions(
  type: TramiteFormFieldType,
): boolean {
  return ["select", "radio", "checkbox"].includes(type);
}

export function parseTramiteFormFields(raw: unknown): SiteTramiteFormField[] {
  if (!Array.isArray(raw)) return [];
  const used = new Set<string>();
  const fields: SiteTramiteFormField[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    if (typeof row.id !== "string" || !row.id.trim()) continue;
    if (typeof row.label !== "string" || !row.label.trim()) continue;
    if (typeof row.type !== "string" || !isTramiteFormFieldType(row.type)) {
      continue;
    }
    const name =
      typeof row.name === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(row.name)
        ? row.name
        : slugifyTramite(row.label).replace(/-/g, "_");
    if (!name || used.has(name) || (TRAMITE_RESERVED_FIELD_NAMES as readonly string[]).includes(name)) continue;
    used.add(name);

    const field: SiteTramiteFormField = {
      id: row.id.trim(),
      name,
      type: row.type,
      label: row.label.trim().slice(0, 160),
      required: row.required === true,
    };

    if (typeof row.maxLength === "number" && Number.isFinite(row.maxLength)) {
      const maxLength = Math.round(row.maxLength);
      if (maxLength >= 1 && maxLength <= 4000) field.maxLength = maxLength;
    }
    if (typeof row.placeholder === "string" && row.placeholder.trim()) {
      field.placeholder = row.placeholder.trim().slice(0, 160);
    }
    if (tramiteFormFieldNeedsOptions(row.type) && !Array.isArray(row.options)) continue;
    if (tramiteFormFieldNeedsOptions(row.type) && Array.isArray(row.options)) {
      const options = row.options
        .filter(
          (option): option is { value: string; label: string } =>
            Boolean(
              option &&
                typeof option === "object" &&
                !Array.isArray(option) &&
                typeof (option as { value?: unknown }).value === "string" &&
                typeof (option as { label?: unknown }).label === "string" &&
                (option as { value: string }).value.trim() &&
                (option as { label: string }).label.trim(),
            ),
        )
        .map((option) => ({
          value: option.value.trim().slice(0, 80),
          label: option.label.trim().slice(0, 160),
        }));
      if (options.length === 0) continue;
      field.options = options;
    }

    fields.push(field);
  }

  return fields.slice(0, 30);
}
