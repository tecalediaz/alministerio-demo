"use server";
import {toTramiteDTO as mapRow} from "@/lib/tramite-dto";

import { and, desc, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notifyPublicSite } from "@/lib/public-site-revalidate";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { z } from "zod";
import { getDb } from "@/db";
import { siteTramites, siteTramiteSubmissions } from "@/db/schema";
import { canAccessTramites } from "@/lib/auth/roles";
import { canManageAreaTramites } from "@/lib/auth/area-access";
import { loadAreaRecords } from "@/lib/areas/runtime";
import { getSession } from "@/lib/auth/session";
import { currentAccessWhere } from "@/lib/auth/current-access-query";
import {
  canMoveTramite,
  manageableLiveTramiteWhere,
  manageableTramiteWhere,
  notificationEmailSchema,
  tramiteFormFieldsError,
  tramitePublicationError,
  tramiteHistoryActionError,
} from "@/lib/tramite-management";
import { deleteObjectR2, putObjectR2, r2Configured } from "@/lib/r2";
import {
  TRAMITE_COPY_MAX,
  TRAMITE_IMAGE_HEIGHT,
  TRAMITE_IMAGE_MAX_BYTES,
  TRAMITE_IMAGE_WIDTH,
  TRAMITE_SLUG_MAX,
  TRAMITE_TITLE_MAX,
  copiedAreaNeed,
  isAllowedTramiteImageType,
  parseTramiteFormFields,
  siteTramiteImagePublicUrl,
  siteTramiteR2Key,
  slugifyTramite,
  type SiteTramiteFormField,
} from "@/lib/site-tramites";

import { tramiteKinds, tramiteConfigSchema, bookingFields, registrationFieldsError, type TramiteConfig, type ManagedTramiteKind } from "@/lib/tramite-types";
import { saveDocuments } from "@/lib/tramite-documents";
import { registrationScheduleError } from "@/lib/tramite-kinds";
import { removeStoredFiles, replacedDocumentKeys, tramiteDocumentKeys, tramiteImageKey } from "@/lib/tramite-storage";
import { paginaWebOpenTo } from "@/lib/pagina-web";
export type SiteTramiteKind = ManagedTramiteKind | "pagos" | "actividad";

export type SiteTramiteDTO = {
  id: string;
  slug: string;
  title: string;
  areaSlug: string;
  need: string;
  imageUrl: string | null;
  summary: string;
  who: string;
  how: string;
  requirements: string;
  notes: string;
  /** Private CMS setting; public endpoints must never serialize this field. */
  notificationEmail: string | null;
  bookingCounts?: Record<string, number>;
  registrationCount?: number;
  formFields: SiteTramiteFormField[];
  kind: SiteTramiteKind;
  typeConfig: TramiteConfig;
  published: boolean;
  publishedAt: string | null;
  sortOrder: number;
  archivedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
};

export type SiteTramiteListItem = {
  kind: SiteTramiteKind;
  id: string;
  slug: string;
  title: string;
  areaSlug: string;
  published: boolean;
  imageUrl: string | null;
  archivedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
};

export type TramiteActionState = { error?: string; ok?: boolean; id?: string };

const textSchema = z.object({
  kind: z.enum(tramiteKinds).default("form"),
  title: z
    .string()
    .trim()
    .min(3, "El título necesita al menos 3 caracteres")
    .max(TRAMITE_TITLE_MAX, `Máximo ${TRAMITE_TITLE_MAX} caracteres`),
  slug: z
    .string()
    .trim()
    .min(2, "El enlace necesita al menos 2 caracteres")
    .max(TRAMITE_SLUG_MAX)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Usá solo minúsculas, números y guiones.",
    ),
  areaSlug: z.string().trim().min(1, "Elegí un área responsable."),
  summary: z
    .string()
    .trim()
    .min(1, "Completá qué es el trámite.")
    .max(TRAMITE_COPY_MAX),
  who: z.string().trim().max(TRAMITE_COPY_MAX),
  how: z.string().trim().max(TRAMITE_COPY_MAX),
  requirements: z.string().trim().max(TRAMITE_COPY_MAX),
  notes: z.string().trim().max(TRAMITE_COPY_MAX),
  notificationEmail: notificationEmailSchema,
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

async function requireTramitesSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  // Página Web es solo para Administración, también en el servidor.
  if (!canAccessTramites(session) || !paginaWebOpenTo(session.roleSlug)) redirect("/");
  return session;
}

/** Lee la configuración del tipo; con inscripción, "Programar" sin fecha tiene su propio aviso. */
function readTypeConfig(formData: FormData, kind: string): { ok: true; config: TramiteConfig } | { ok: false; error: string } {
  let raw: unknown;
  try { raw = JSON.parse(String(formData.get("typeConfig") || "{}")); } catch { return { ok: false, error: "Revisá las fechas, los cupos y los enlaces de documentos." }; }
  if (kind === "inscripcion") {
    const scheduleError = registrationScheduleError((raw as { registration?: unknown } | null)?.registration);
    if (scheduleError) return { ok: false, error: scheduleError };
  }
  let config: TramiteConfig;
  try { config = tramiteConfigSchema.parse(raw); } catch { return { ok: false, error: "Revisá las fechas, los cupos y los enlaces de documentos." }; }
  try { config = tramiteConfigSchema.parse({ ...config, activitySchedule: JSON.parse(String(formData.get("activitySchedule") || "[]")) }); }
  catch { return { ok: false, error: "Revisá los días y horarios de la actividad: elegí al menos un día y un horario de fin posterior al inicio." }; }
  return { ok: true, config };
}

async function originForImageUrl(): Promise<string | undefined> {
  const env = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_PUBLIC_URL ||
    ""
  ).trim();
  if (env) return env.replace(/\/$/, "");
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) {
    return production.startsWith("http")
      ? production.replace(/\/$/, "")
      : `https://${production}`;
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  if (!host) return undefined;
  const proto =
    h.get("x-forwarded-proto") ||
    (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}


function readCopy(formData: FormData) {
  return textSchema.safeParse({
    kind: formData.get("kind") || "form",
    title: formData.get("title"),
    slug: slugifyTramite(String(formData.get("slug") ?? "")),
    areaSlug: formData.get("areaSlug"),
    summary: formData.get("summary") ?? "",
    who: formData.get("who") ?? "",
    how: formData.get("how") ?? "",
    requirements: formData.get("requirements") ?? "",
    notes: formData.get("notes") ?? "",
    notificationEmail: formData.get("notificationEmail") ?? "",
    sortOrder: formData.get("sortOrder") || 0,
  });
}

const FORM_FIELDS_REQUIRED_ERROR = "Agregá al menos un campo.";

function readFormFields(formData: FormData): SiteTramiteFormField[] {
  const raw = formData.get("formFields");
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    return parseTramiteFormFields(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

function missingFormFieldsError(formData: FormData): string | null {
  const raw = formData.get("formFields");
  if (typeof raw !== "string") return FORM_FIELDS_REQUIRED_ERROR;
  try {
    return tramiteFormFieldsError(JSON.parse(raw) as unknown);
  } catch {
    return FORM_FIELDS_REQUIRED_ERROR;
  }
}

async function uniqueSlug(base: string, exceptId?: string): Promise<string> {
  const db = getDb();
  let slug = base;
  let n = 2;
  while (n < 50) {
    const [existing] = exceptId
      ? await db
          .select({ id: siteTramites.id })
          .from(siteTramites)
          .where(and(eq(siteTramites.slug, slug), ne(siteTramites.id, exceptId)))
          .limit(1)
      : await db
          .select({ id: siteTramites.id })
          .from(siteTramites)
          .where(eq(siteTramites.slug, slug))
          .limit(1);
    if (!existing) return slug;
    const suffix = `-${n}`;
    slug = `${base.slice(0, TRAMITE_SLUG_MAX - suffix.length)}${suffix}`;
    n += 1;
  }
  return `${base.slice(0, 67)}-${crypto.randomUUID().slice(0, 8)}`;
}

async function readImageFromForm(
  formData: FormData,
  field: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const value = formData.get(field);
  if (!value || typeof value === "string") return null;
  const blob = value as Blob;
  if (!blob.size) return null;
  const mimeType = blob.type || "application/octet-stream";
  const buffer = Buffer.from(await blob.arrayBuffer());
  return { buffer, mimeType };
}

async function prepareTramiteImage(
  input: Buffer,
  mimeType: string,
): Promise<{ buffer: Buffer; mimeType: string }> {
  if (!isAllowedTramiteImageType(mimeType)) {
    throw new Error("Usá JPG, PNG o WebP.");
  }
  if (input.byteLength > TRAMITE_IMAGE_MAX_BYTES) {
    throw new Error("La imagen no puede superar 20 MB.");
  }

  try {
    const pipeline = sharp(input, { failOn: "none" }).rotate();
    const meta = await pipeline.metadata();
    if (!meta.width || !meta.height) {
      throw new Error("La imagen no es válida.");
    }
    const buffer = await pipeline
      .resize({
        width: TRAMITE_IMAGE_WIDTH,
        height: TRAMITE_IMAGE_HEIGHT,
        fit: "cover",
        position: "centre",
      })
      .webp({ quality: 82 })
      .toBuffer();
    return { buffer, mimeType: "image/webp" };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Usá")) throw error;
    if (error instanceof Error && error.message.startsWith("La imagen")) {
      throw error;
    }
    throw new Error("La imagen no es válida.");
  }
}

export async function listTramitesForAdmin(): Promise<SiteTramiteListItem[]> {
  const session = await requireTramitesSession();
  const db = getDb();
  const rows = await db
    .select({
      id: siteTramites.id,
      slug: siteTramites.slug,
      title: siteTramites.title,
      kind: siteTramites.kind,
      areaSlug: siteTramites.areaSlug,
      published: siteTramites.published,
      imageUrl: siteTramites.imageUrl,
      archivedAt: siteTramites.archivedAt,
      deletedAt: siteTramites.deletedAt,
      createdAt: siteTramites.createdAt,
    })
    .from(siteTramites)
    .where(manageableTramiteWhere(session, await loadAreaRecords()))
    .orderBy(desc(siteTramites.updatedAt));
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    kind: row.kind,
    areaSlug: row.areaSlug,
    published: row.published,
    imageUrl: row.imageUrl,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getTramiteForAdmin(
  id: string,
): Promise<SiteTramiteDTO | null> {
  const session = await requireTramitesSession();
  if (!z.string().uuid().safeParse(id).success) return null;
  const db = getDb();
  const [row] = await db
    .select()
    .from(siteTramites)
    .where(and(eq(siteTramites.id, id), manageableTramiteWhere(session, await loadAreaRecords())))
    .limit(1);
  if (!row) return null;
  const item = mapRow(row);
  if (["turnos", "actividad"].includes(row.kind)) {
    const counts = await db.select({ slot: sql<string>`${siteTramiteSubmissions.answers}->>'reserva'`, count: sql<number>`count(*)::int` }).from(siteTramiteSubmissions).where(eq(siteTramiteSubmissions.tramiteId, id)).groupBy(sql`${siteTramiteSubmissions.answers}->>'reserva'`);
    item.bookingCounts = Object.fromEntries(counts.map(c => [c.slot, c.count]));
  }
  if (row.kind === "inscripcion") {
    const [count] = await db.select({ total: sql<number>`count(*)::int` }).from(siteTramiteSubmissions).where(eq(siteTramiteSubmissions.tramiteId, id));
    item.registrationCount = count?.total ?? 0;
  }
  return item;
}

export async function createTramiteAction(
  _prev: TramiteActionState,
  formData: FormData,
): Promise<TramiteActionState> {
  const session = await requireTramitesSession();

  const parsed = readCopy(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const areas = await loadAreaRecords();
  const area = areas.find((item) => item.slug === parsed.data.areaSlug);
  if (!area) return { error: "Elegí un área válida." };
  if (!canManageAreaTramites(session, area.slug, areas)) {
    return { error: "No tenés permiso para gestionar trámites de esa área." };
  }

  const readConfig = readTypeConfig(formData, parsed.data.kind);
  if (!readConfig.ok) return { error: readConfig.error };
  let typeConfig: TramiteConfig = readConfig.config;
  if (["turnos", "actividad"].includes(parsed.data.kind) && !typeConfig.slots.length) return { error: "Agregá al menos una fecha con lugar y cupo." };
  if (parsed.data.kind === "documentos" && !typeConfig.documents.length) return { error: "Agregá al menos un documento." };
  const fieldsError = ["form", "inscripcion"].includes(parsed.data.kind) ? missingFormFieldsError(formData) : null;
  if (fieldsError) return { error: fieldsError };
  if (parsed.data.kind === "inscripcion") {
    if (!typeConfig.registration) return { error: "Configurá el cupo de inscripción." };
    const error = registrationFieldsError(readFormFields(formData));
    if (error) return { error };
  }

  const image = await readImageFromForm(formData, "image");
  if (!image) {
    return { error: "Subí una imagen." };
  }
  if (!r2Configured()) {
    return { error: "Falta configurar el almacenamiento de imágenes (R2)." };
  }

  const id = crypto.randomUUID();
  const imageVersion = crypto.randomUUID();
  const imageKey = siteTramiteR2Key(id, imageVersion);
  const now = new Date();
  const slug = await uniqueSlug(parsed.data.slug);

  let prepared: { buffer: Buffer; mimeType: string };
  try {
    prepared = await prepareTramiteImage(image.buffer, image.mimeType);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "La imagen no es válida.",
    };
  }
  try {
    await putObjectR2(imageKey, prepared.buffer, prepared.mimeType);
  } catch (error) {
    await deleteObjectR2(imageKey);
    return {
      error:
        error instanceof Error ? error.message : "No se pudo subir la imagen.",
    };
  }
  const imageUrl = siteTramiteImagePublicUrl(
    id,
    imageVersion,
    await originForImageUrl(),
  );

  let documentKeys: string[] = [];
  if (parsed.data.kind === "documentos") {
    try { const saved = await saveDocuments(typeConfig, formData, id, (await originForImageUrl()) ?? ""); typeConfig = saved.config; documentKeys = saved.keys; }
    catch (error) { await deleteObjectR2(imageKey); return { error: error instanceof Error ? error.message : "No se pudieron cargar los archivos." }; }
  }
  try {
    const db = getDb();
    const inserted = await db.execute(sql`INSERT INTO site_tramites
      (id, slug, title, area_slug, need, image_url, image_alt, summary, who, how,
       requirements, notes, notification_email, form_fields, kind, type_config, published, sort_order, created_at, updated_at)
      SELECT ${id}::uuid, ${slug}, ${parsed.data.title}, ${area.slug}, ${copiedAreaNeed(areas, area.slug) ?? area.need},
        ${imageUrl}, ${parsed.data.title}, ${parsed.data.summary}, ${parsed.data.who},
        ${parsed.data.how}, ${parsed.data.requirements}, ${parsed.data.notes},
        ${parsed.data.notificationEmail}, ${JSON.stringify(["form", "inscripcion"].includes(parsed.data.kind) ? readFormFields(formData) : parsed.data.kind === "documentos" ? [] : bookingFields(typeConfig))}::jsonb,
        ${parsed.data.kind}::site_tramite_kind, ${JSON.stringify(typeConfig)}::jsonb, false, ${parsed.data.sortOrder}, ${now.toISOString()}::timestamptz, ${now.toISOString()}::timestamptz
      WHERE ${currentAccessWhere(session)} RETURNING id`);
    if (!inserted.rows.length) {
      await deleteObjectR2(imageKey);
      await Promise.all(documentKeys.map(deleteObjectR2));
      return { error: "Tus permisos cambiaron. Iniciá sesión nuevamente antes de guardar." };
    }
  } catch {
    await deleteObjectR2(imageKey);
    await Promise.all(documentKeys.map(deleteObjectR2));
    return { error: "No se pudo guardar el trámite." };
  }

  revalidatePath("/tramites");
  revalidatePath("/pagina/tramites");
  notifyPublicSite();
  return { ok: true, id };
}

export async function updateTramiteAction(
  _prev: TramiteActionState,
  formData: FormData,
): Promise<TramiteActionState> {
  const session = await requireTramitesSession();

  const id = String(formData.get("id") ?? "");
  if (!z.string().uuid().safeParse(id).success) {
    return { error: "Trámite inválido." };
  }

  const parsed = readCopy(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const areas = await loadAreaRecords();
  const area = areas.find((item) => item.slug === parsed.data.areaSlug);
  if (!area) return { error: "Elegí un área válida." };
  if (!canManageAreaTramites(session, area.slug, areas)) {
    return { error: "No tenés permiso para gestionar trámites de esa área." };
  }

  const readConfig = readTypeConfig(formData, parsed.data.kind);
  if (!readConfig.ok) return { error: readConfig.error };
  let typeConfig: TramiteConfig = readConfig.config;
  if (["turnos", "actividad"].includes(parsed.data.kind) && !typeConfig.slots.length) return { error: "Agregá al menos una fecha con lugar y cupo." };
  if (parsed.data.kind === "documentos" && !typeConfig.documents.length) return { error: "Agregá al menos un documento." };
  const fieldsError = ["form", "inscripcion"].includes(parsed.data.kind) ? missingFormFieldsError(formData) : null;
  if (fieldsError) return { error: fieldsError };
  if (parsed.data.kind === "inscripcion") {
    if (!typeConfig.registration) return { error: "Configurá el cupo de inscripción." };
    const error = registrationFieldsError(readFormFields(formData));
    if (error) return { error };
  }

  const db = getDb();
  const [existing] = await db
    .select({
      id: siteTramites.id,
      imageUrl: siteTramites.imageUrl,
      areaSlug: siteTramites.areaSlug,
      need: siteTramites.need,
      published: siteTramites.published,
      kind: siteTramites.kind,
      typeConfig: siteTramites.typeConfig,
      updatedAtVersion: sql<string>`${siteTramites.updatedAt}::text`,
    })
    .from(siteTramites)
    .where(and(eq(siteTramites.id, id), manageableLiveTramiteWhere(session, await loadAreaRecords())))
    .limit(1);
  if (!existing) return { error: "No se encontró el trámite." };
  if (!canMoveTramite(session, existing.areaSlug, area.slug, areas)) {
    return { error: "No tenés permiso para cambiar el área de este trámite." };
  }
  if (existing.kind !== parsed.data.kind) return { error: "El tipo de un trámite creado no se puede cambiar." };
  if (existing.published && parsed.data.kind !== "documentos" && !parsed.data.notificationEmail) {
    return { error: "El trámite publicado necesita un correo para los avisos." };
  }

  const now = new Date();
  const slug = await uniqueSlug(parsed.data.slug, id);
  let imageUrl = existing.imageUrl;
  let uploadedImageKey: string | null = null;
  const image = await readImageFromForm(formData, "image");
  if (!existing.imageUrl && !image) {
    return { error: "Subí una imagen." };
  }

  if (image) {
    if (!r2Configured()) {
      return { error: "Falta configurar el almacenamiento de imágenes (R2)." };
    }
    let prepared: { buffer: Buffer; mimeType: string };
    try {
      prepared = await prepareTramiteImage(image.buffer, image.mimeType);
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "La imagen no es válida.",
      };
    }
    const imageVersion = crypto.randomUUID();
    uploadedImageKey = siteTramiteR2Key(id, imageVersion);
    try {
      await putObjectR2(uploadedImageKey, prepared.buffer, prepared.mimeType);
    } catch (error) {
      await deleteObjectR2(uploadedImageKey);
      return {
        error:
          error instanceof Error ? error.message : "No se pudo subir la imagen.",
      };
    }
    imageUrl = siteTramiteImagePublicUrl(
      id,
      imageVersion,
      await originForImageUrl(),
    );
  }

  let documentKeys: string[] = [];
  if (parsed.data.kind === "documentos") {
    try { const saved = await saveDocuments(typeConfig, formData, id, (await originForImageUrl()) ?? "", existing.typeConfig); typeConfig = saved.config; documentKeys = saved.keys; }
    catch (error) { if (uploadedImageKey) await deleteObjectR2(uploadedImageKey); return { error: error instanceof Error ? error.message : "No se pudieron cargar los archivos." }; }
  }
  try {
    const updated = await db
      .update(siteTramites)
      .set({
        slug,
        title: parsed.data.title,
        areaSlug: area.slug,
        need: existing.areaSlug === area.slug ? existing.need : (copiedAreaNeed(areas, area.slug) ?? area.need),
        imageUrl,
        imageAlt: parsed.data.title,
        summary: parsed.data.summary,
        who: parsed.data.who,
        how: parsed.data.how,
        requirements: parsed.data.requirements,
        notes: parsed.data.notes,
        notificationEmail: parsed.data.notificationEmail,
        typeConfig,
        formFields: ["form", "inscripcion"].includes(parsed.data.kind) ? readFormFields(formData) : parsed.data.kind === "documentos" ? [] : bookingFields(typeConfig),
        sortOrder: parsed.data.sortOrder,
        updatedAt: now,
      })
      .where(and(
        eq(siteTramites.id, id),
        manageableLiveTramiteWhere(session, await loadAreaRecords()),
        eq(siteTramites.areaSlug, existing.areaSlug),
        eq(siteTramites.published, existing.published),
        sql`${siteTramites.updatedAt}::text = ${existing.updatedAtVersion}`,
      ))
      .returning({ id: siteTramites.id });
    if (!updated.length) {
      if (uploadedImageKey) await deleteObjectR2(uploadedImageKey);
      await Promise.all(documentKeys.map(deleteObjectR2));
      return { error: "El trámite cambió mientras editabas. Recargá la página." };
    }
    // Ya guardado: se borran la foto y los documentos reemplazados (sin frenar si R2 falla).
    await removeStoredFiles([
      uploadedImageKey ? tramiteImageKey(id, existing.imageUrl) : null,
      ...(parsed.data.kind === "documentos" ? replacedDocumentKeys(id, existing.typeConfig, typeConfig) : []),
    ].filter((key) => key !== uploadedImageKey), "Trámite actualizado");
  } catch {
    if (uploadedImageKey) await deleteObjectR2(uploadedImageKey);
    await Promise.all(documentKeys.map(deleteObjectR2));
    return { error: "No se pudo guardar. Conservá las fechas con reservas y no reduzcas el cupo por debajo de las reservas o inscripciones confirmadas. Volvé a intentarlo." };
  }

  revalidatePath("/tramites");
  revalidatePath("/pagina/tramites");
  notifyPublicSite();
  revalidatePath(`/tramites/${id}`);
  return { ok: true };
}

export async function setTramitePublishedAction(
  id: string,
  published: boolean,
): Promise<TramiteActionState> {
  const session = await requireTramitesSession();
  if (!z.string().uuid().safeParse(id).success) {
    return { error: "Trámite inválido." };
  }

  const db = getDb();
  const [existing] = await db
    .select({
      id: siteTramites.id,
      publishedAt: siteTramites.publishedAt,
      areaSlug: siteTramites.areaSlug,
      kind: siteTramites.kind,
      archivedAt: siteTramites.archivedAt,
      notificationEmail: siteTramites.notificationEmail,
      formFields: siteTramites.formFields,
      typeConfig: siteTramites.typeConfig,
      updatedAtVersion: sql<string>`${siteTramites.updatedAt}::text`,
    })
    .from(siteTramites)
    .where(and(eq(siteTramites.id, id), manageableLiveTramiteWhere(session, await loadAreaRecords())))
    .limit(1);
  if (!existing) return { error: "No se encontró el trámite." };
  if (published) {
    const error = tramitePublicationError(existing);
    if (error) return { error };
  }

  const now = new Date();
  const updated = await db
    .update(siteTramites)
    .set({
      published,
      publishedAt: published
        ? (existing.publishedAt ?? now)
        : existing.publishedAt,
      updatedAt: now,
    })
    .where(and(
      eq(siteTramites.id, id),
      manageableLiveTramiteWhere(session, await loadAreaRecords()),
      eq(siteTramites.areaSlug, existing.areaSlug),
      sql`${siteTramites.updatedAt}::text = ${existing.updatedAtVersion}`,
    ))
    .returning({ id: siteTramites.id });
  if (!updated.length) {
    return { error: "El trámite cambió. Recargá antes de publicar o despublicar." };
  }

  revalidatePath("/tramites");
  revalidatePath("/pagina/tramites");
  notifyPublicSite();
  revalidatePath(`/tramites/${id}`);
  return { ok: true };
}

export async function changeTramiteHistoryAction(id: string, action: "delete" | "purge"): Promise<TramiteActionState> {
  const session = await requireTramitesSession();
  if (!z.string().uuid().safeParse(id).success || !["delete", "purge"].includes(action)) return { error: "Acción inválida." };
  if (action === "purge" && session.roleSlug !== "admin") return { error: "Solo el administrador puede retirar definitivamente un trámite." };
  const db = getDb();
  const [row] = await db.select({ archivedAt: siteTramites.archivedAt, deletedAt: siteTramites.deletedAt, version: sql<string>`${siteTramites.updatedAt}::text` }).from(siteTramites)
    .where(and(eq(siteTramites.id, id), manageableTramiteWhere(session, await loadAreaRecords()))).limit(1);
  if (!row) return { error: "No se encontró el trámite." };
  const stateError = tramiteHistoryActionError(row, action, session.roleSlug);
  if (stateError) return { error: stateError };
  const scope = and(eq(siteTramites.id, id), manageableTramiteWhere(session, await loadAreaRecords()), sql`${siteTramites.updatedAt}::text = ${row.version}`);
  let purged: { imageUrl: string | null; typeConfig: TramiteConfig } | undefined;
  try {
    const changed = action === "purge"
      ? await db.delete(siteTramites).where(scope).returning({ id: siteTramites.id, imageUrl: siteTramites.imageUrl, typeConfig: siteTramites.typeConfig })
      : await db.update(siteTramites).set({ published: false, archivedAt: new Date(), deletedAt: new Date(), updatedAt: new Date() }).where(scope).returning({ id: siteTramites.id, imageUrl: siteTramites.imageUrl, typeConfig: siteTramites.typeConfig });
    if (!changed.length) return { error: "El trámite cambió. Recargá la página." };
    if (action === "purge") purged = changed[0];
  } catch {
    return { error: action === "purge" ? "No se puede retirar un trámite con formularios recibidos. Su historial debe conservarse." : "No se pudo actualizar el trámite." };
  }
  // Retirado de la base: se borran su foto y sus documentos (sin frenar si R2 falla).
  if (purged) await removeStoredFiles([tramiteImageKey(id, purged.imageUrl), ...tramiteDocumentKeys(id, purged.typeConfig)], "Trámite retirado");
  revalidatePath("/tramites", "layout");
  revalidatePath("/pagina/tramites", "layout");
  notifyPublicSite();
  return { ok: true };
}
