import { registrationFieldsError, tramiteConfigSchema } from "@/lib/tramite-types";
import { and, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { siteTramites } from "@/db/schema";
import { canManageAreaTramites } from "@/lib/auth/area-access";
import { currentAccessWhere } from "@/lib/auth/current-access-query";
import {
  parseTramiteFormFields,
  TRAMITE_RESERVED_FIELD_NAMES,
} from "@/lib/site-tramites";

export type TramiteManagementSession = {
  roleSlug: string;
  areaMemberships: { areaSlug: string; canManageTramites: boolean; canManageContent?: boolean }[];
};

export function manageableTramiteAreas<T extends { slug: string }>(session: TramiteManagementSession, areas: readonly T[]) {
  return areas.filter((area) => area.slug !== "general" && canManageAreaTramites(session, area.slug, areas));
}

function canManageStoredArea(session: TramiteManagementSession, slug: string, areas: readonly { slug: string }[]) {
  return slug !== "general" && canManageAreaTramites(session, slug, areas);
}

export function canMoveTramite(
  session: TramiteManagementSession,
  currentArea: string,
  targetArea: string,
  areas: readonly { slug: string }[],
): boolean {
  return canManageStoredArea(session, currentArea, areas) && canManageStoredArea(session, targetArea, areas);
}

/** Always apply to reads and writes so a concurrent reassignment cannot bypass the scope. */
export function manageableTramiteWhere(session: TramiteManagementSession & { sub: string; accessVersion: number }, areas: readonly { slug: string }[]) {
  const slugs = manageableTramiteAreas(session, areas).map((area) => area.slug);
  return and(
    inArray(siteTramites.kind, ["form", "inscripcion", "turnos", "documentos"]),
    slugs.length ? inArray(siteTramites.areaSlug, slugs) : sql`false`,
    currentAccessWhere(session),
    sql`(${session.roleSlug} IN ('admin','redes_sistemas') OR EXISTS (
      SELECT 1 FROM user_area_memberships m WHERE m.user_id=${session.sub}::uuid
      AND m.area_slug=${siteTramites.areaSlug}
      AND m.can_manage_content=true))`,
  );
}

export function manageableLiveTramiteWhere(session: TramiteManagementSession & { sub: string; accessVersion: number }, areas: readonly { slug: string }[]) {
  return and(manageableTramiteWhere(session, areas), isNull(siteTramites.archivedAt), isNull(siteTramites.deletedAt));
}

export const notificationEmailSchema = z.string()
  .trim()
  .max(254, "El correo es demasiado largo.")
  .refine(
    (value) => value === "" || z.email().safeParse(value).success,
    "Ingresá un único correo válido para los avisos.",
  )
  .transform((value) => value || null);

export function normalizeTramiteNotificationEmail(value: unknown): string | null {
  return notificationEmailSchema.parse(value ?? "");
}

export function tramiteFormFieldsError(raw: unknown): string | null {
  if (!Array.isArray(raw) || raw.length === 0) return "Agregá al menos un campo.";
  if (raw.some((field) =>
    field && typeof field === "object" && typeof field.name === "string" &&
    (TRAMITE_RESERVED_FIELD_NAMES as readonly string[]).includes(field.name.trim()),
  )) {
    return "Uno de los campos usa un nombre reservado. Cambiá su nombre.";
  }
  const fields = parseTramiteFormFields(raw);
  if (fields.length !== raw.length || fields.some((field) =>
    ["select", "radio", "checkbox"].includes(field.type) && !field.options?.length,
  )) {
    return "Revisá los nombres y las opciones de todos los campos del formulario.";
  }
  return null;
}

export function tramitePublicationError(item: {
  kind: string;
  archivedAt: Date | null;
  notificationEmail: string | null;
  formFields: unknown;
  typeConfig?: unknown;
}): string | null {
  if (item.kind === "pagos") return "La acreditación se gestiona en su sección.";
  if (item.archivedAt) return "No se puede publicar un trámite archivado.";
  if (item.kind === "inscripcion") {
    const parsed = tramiteConfigSchema.safeParse(item.typeConfig);
    if (!parsed.success || !parsed.data.registration) return "Configurá el cupo y las fechas de inscripción antes de publicar.";
    const error = registrationFieldsError(parseTramiteFormFields(item.formFields));
    if (error) return error;
  }
  if (item.kind === "documentos") {
    const parsed = tramiteConfigSchema.safeParse(item.typeConfig);
    return parsed.success && parsed.data.documents.length && parsed.data.documents.every(d => d.url) ? null : "Agregá un documento válido antes de publicar.";
  }
  if (["turnos", "actividad"].includes(item.kind)) {
    const parsed = tramiteConfigSchema.safeParse(item.typeConfig);
    if (!parsed.success || !parsed.data.slots.some(s => new Date(s.date).getTime() > Date.now())) return "Agregá una fecha futura con cupo antes de publicar.";
  }
  const email = notificationEmailSchema.safeParse(item.notificationEmail);
  if (!email.success || !email.data) {
    return "Completá un correo válido para los avisos antes de publicar.";
  }
  return tramiteFormFieldsError(item.formFields);
}

export type TramiteHistoryAction = "delete" | "purge";

export function tramiteHistoryActionError(
  item: { archivedAt: Date | null; deletedAt: Date | null },
  action: TramiteHistoryAction,
  roleSlug: string,
): string | null {
  if (action === "purge" && roleSlug !== "admin") return "Solo el administrador puede retirar definitivamente un trámite.";
  if (action === "purge" ? !item.deletedAt : item.deletedAt) return "La acción no corresponde al estado del trámite.";
  return null;
}
