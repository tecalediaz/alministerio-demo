"use server";

import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notifyPublicSite } from "@/lib/public-site-revalidate";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { z } from "zod";
import { getDb } from "@/db";
import { siteTramitePagos, siteTramites } from "@/db/schema";
import { canAccessAcreditacion, canDeletePrograma } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { loadAreaRecords } from "@/lib/areas/runtime";
import { deleteObjectR2, putObjectR2, r2Configured } from "@/lib/r2";
import { programaSaveError } from "@/lib/form-errors";
import { paginaWebOpenTo } from "@/lib/pagina-web";
import {
  ACREDITACION_AREA_SLUG,
  ACREDITACION_TITLE,
  PAGO_PERIODO_MAX,
  parseScheduledAtLocal,
} from "@/lib/site-pagos";
import {
  TRAMITE_COPY_MAX,
  TRAMITE_IMAGE_HEIGHT,
  TRAMITE_IMAGE_MAX_BYTES,
  TRAMITE_IMAGE_WIDTH,
  TRAMITE_TITLE_MAX,
  copiedAreaNeed,
  isAllowedTramiteImageType,
  siteTramiteImagePublicUrl,
  siteTramiteR2Key,
} from "@/lib/site-tramites";

export type AcreditacionTramiteDTO = {
  id: string;
  slug: string;
  title: string;
  imageUrl: string | null;
  summary: string;
  published: boolean;
};

export type SitePagoDTO = {
  id: string;
  programa: string;
  periodo: string;
  scheduledAt: string;
  paidAt: string | null;
  note: string;
  published: boolean;
};

export type AcreditacionActionState = {
  error?: string;
  ok?: boolean;
  programaId?: string;
  fieldErrors?: { title?: string; summary?: string };
};

async function requireAcreditacionSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  // Página Web (Programas) es solo para Administración, también en el servidor.
  if (!canAccessAcreditacion(session) || !paginaWebOpenTo(session.roleSlug)) redirect("/");
  return session;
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

const fichaSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "El título necesita al menos 3 caracteres")
    .max(TRAMITE_TITLE_MAX, `Máximo ${TRAMITE_TITLE_MAX} caracteres`),
  summary: z.string().trim().max(TRAMITE_COPY_MAX, `La descripción admite hasta ${TRAMITE_COPY_MAX} caracteres.`),
});

const pagoSchema = z.object({
  periodo: z
    .string()
    .trim()
    .min(2, "El periodo necesita al menos 2 caracteres")
    .max(PAGO_PERIODO_MAX),
});

function revalidateAcreditacion() {
  revalidatePath("/acreditacion", "layout");
  revalidatePath("/pagina/programas", "layout");
  revalidatePath("/tramites");
  notifyPublicSite();
}

function mapPago(row: {
  id: string;
  programa: string;
  periodo: string;
  scheduledAt: Date;
  paidAt: Date | null;
  note: string;
  published: boolean;
}): SitePagoDTO {
  return {
    id: row.id,
    programa: row.programa,
    periodo: row.periodo,
    scheduledAt: row.scheduledAt.toISOString(),
    paidAt: row.paidAt?.toISOString() ?? null,
    note: row.note,
    published: row.published,
  };
}

export async function getAcreditacionForAdmin(programaId?: string): Promise<{
  tramite: AcreditacionTramiteDTO | null;
  pagos: SitePagoDTO[];
}> {
  await requireAcreditacionSession();
  const db = getDb();
  const [row] = await db
    .select({
      id: siteTramites.id,
      slug: siteTramites.slug,
      title: siteTramites.title,
      imageUrl: siteTramites.imageUrl,
      summary: siteTramites.summary,
      published: siteTramites.published,
    })
    .from(siteTramites)
    .where(and(eq(siteTramites.kind, "pagos"), eq(siteTramites.id, programaId ?? "00000000-0000-0000-0000-000000000000")))
    .limit(1);

  if (!row) return { tramite: null, pagos: [] };

  const pagos = await db
    .select({
      id: siteTramitePagos.id,
      programa: siteTramitePagos.programa,
      periodo: siteTramitePagos.periodo,
      scheduledAt: siteTramitePagos.scheduledAt,
      paidAt: siteTramitePagos.paidAt,
      note: siteTramitePagos.note,
      published: siteTramitePagos.published,
    })
    .from(siteTramitePagos)
    .where(eq(siteTramitePagos.tramiteId, row.id))
    .orderBy(desc(siteTramitePagos.scheduledAt), desc(siteTramitePagos.createdAt));

  return { tramite: row, pagos: pagos.map(mapPago) };
}

export async function saveAcreditacionFichaAction(
  _prev: AcreditacionActionState,
  formData: FormData,
): Promise<AcreditacionActionState> {
  await requireAcreditacionSession();

  const parsed = fichaSchema.safeParse({
    title: formData.get("title") ?? ACREDITACION_TITLE,
    summary: formData.get("summary") ?? "",
  });
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return { error: "Revisá los campos indicados antes de guardar.", fieldErrors: { title: fieldErrors.title?.[0], summary: fieldErrors.summary?.[0] } };
  }

  const area = (await loadAreaRecords()).find((item) => item.slug === ACREDITACION_AREA_SLUG);
  if (!area) return { error: "No se pudo guardar la ficha." };

  const programaId = String(formData.get("programaId") ?? "");
  if (programaId && !z.string().uuid().safeParse(programaId).success) return { error: "Programa inválido." };
  let db: ReturnType<typeof getDb>;
  let existing: typeof siteTramites.$inferSelect | undefined;
  try {
    db = getDb();
    [existing] = programaId ? await db.select().from(siteTramites)
      .where(and(eq(siteTramites.id, programaId), eq(siteTramites.kind, "pagos"))).limit(1) : [];
  } catch (error) {
    console.error("Programas: no se pudo consultar la ficha", error);
    return { error: programaSaveError(error, "database") };
  }
  if (programaId && !existing) return { error: "No se encontró el programa." };

  const image = await readImageFromForm(formData, "image");
  if (image && !r2Configured()) {
    return { error: "Falta configurar el almacenamiento de imágenes (R2)." };
  }

  const now = new Date();
  const id = existing?.id ?? crypto.randomUUID();
  let imageUrl = existing?.imageUrl ?? null;

  if (image) {
    let prepared: { buffer: Buffer; mimeType: string };
    try {
      prepared = await prepareTramiteImage(image.buffer, image.mimeType);
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "La imagen no es válida.",
      };
    }
    try {
      await putObjectR2(siteTramiteR2Key(id), prepared.buffer, prepared.mimeType);
    } catch (error) {
      console.error("Programas: no se pudo subir la foto", error);
      return { error: programaSaveError(error, "image") };
    }
    imageUrl = siteTramiteImagePublicUrl(
      id,
      now.getTime(),
      await originForImageUrl(),
    );
  }

  try {
    if (existing) {
      await db
        .update(siteTramites)
        .set({
          title: parsed.data.title,
          areaSlug: area.slug,
          need: existing.need,
          imageUrl,
          imageAlt: parsed.data.title,
          summary: parsed.data.summary,
          formFields: [],
          kind: "pagos",
          updatedAt: now,
        })
        .where(eq(siteTramites.id, existing.id));
    } else {
      await db.insert(siteTramites).values({
        id,
        slug: `programa-${id}`,
        title: parsed.data.title,
        areaSlug: area.slug,
        need: copiedAreaNeed([area], area.slug) ?? area.need,
        imageUrl,
        imageAlt: parsed.data.title,
        summary: parsed.data.summary,
        who: "",
        how: "",
        requirements: "",
        notes: "",
        formFields: [],
        kind: "pagos",
        published: true,
        publishedAt: now,
        sortOrder: 0,
        createdAt: now,
        updatedAt: now,
      });
    }
  } catch (error) {
    console.error("Programas: no se pudo guardar la ficha", error);
    return { error: programaSaveError(error, "database") };
  }

  revalidateAcreditacion();
  return { ok: true, programaId: id };
}

export async function setAcreditacionPublishedAction(
  programaId: string,
  published: boolean,
): Promise<AcreditacionActionState> {
  await requireAcreditacionSession();
  if (!z.string().uuid().safeParse(programaId).success) return { error: "Programa inválido." };
  const db = getDb();
  const [existing] = await db
    .select({
      id: siteTramites.id,
      publishedAt: siteTramites.publishedAt,
    })
    .from(siteTramites)
    .where(and(eq(siteTramites.kind, "pagos"), eq(siteTramites.id, programaId)))
    .limit(1);
  if (!existing) return { error: "Primero guardá la ficha." };

  const now = new Date();
  await db
    .update(siteTramites)
    .set({
      published,
      publishedAt: published ? (existing.publishedAt ?? now) : existing.publishedAt,
      updatedAt: now,
    })
    .where(eq(siteTramites.id, existing.id));

  revalidateAcreditacion();
  return { ok: true };
}

function readPagoFields(formData: FormData) {
  const parsed = pagoSchema.safeParse({
    periodo: formData.get("periodo") ?? "",
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    } as const;
  }
  const scheduledAt = parseScheduledAtLocal(
    String(formData.get("scheduledAt") ?? ""),
  );
  if (!scheduledAt) {
    return { error: "Indicá fecha y hora de acreditación." } as const;
  }
  return { data: { ...parsed.data, scheduledAt } } as const;
}

export async function savePagoAction(
  _prev: AcreditacionActionState,
  formData: FormData,
): Promise<AcreditacionActionState> {
  await requireAcreditacionSession();
  const db = getDb();
  const programaId = String(formData.get("programaId") ?? "");
  if (!z.string().uuid().safeParse(programaId).success) return { error: "Programa inválido." };
  const [tramite] = await db
    .select({ id: siteTramites.id, title: siteTramites.title })
    .from(siteTramites)
    .where(and(eq(siteTramites.kind, "pagos"), eq(siteTramites.id, programaId)))
    .limit(1);
  if (!tramite) return { error: "No se encontró el programa." };

  const parsed = readPagoFields(formData);
  if ("error" in parsed) return { error: parsed.error };

  const idRaw = String(formData.get("id") ?? "").trim();
  const now = new Date();
  const published = true;

  try {
    if (idRaw) {
      if (!z.string().uuid().safeParse(idRaw).success) {
        return { error: "Pago inválido." };
      }
      const updated = await db
        .update(siteTramitePagos)
        .set({
          programa: tramite.title,
          periodo: parsed.data.periodo,
          scheduledAt: parsed.data.scheduledAt,
          note: "",
          published,
          updatedAt: now,
        })
        .where(and(eq(siteTramitePagos.id, idRaw), eq(siteTramitePagos.tramiteId, tramite.id)))
        .returning({ id: siteTramitePagos.id });
      if (updated.length === 0) return { error: "No se encontró el pago." };
    } else {
      await db.insert(siteTramitePagos).values({
        tramiteId: tramite.id,
        programa: tramite.title,
        periodo: parsed.data.periodo,
        scheduledAt: parsed.data.scheduledAt,
        paidAt: null,
        note: "",
        published,
        createdAt: now,
        updatedAt: now,
      });
    }
  } catch {
    return { error: "No se pudo guardar el pago." };
  }

  revalidateAcreditacion();
  return { ok: true };
}

export async function setPagoPublishedAction(
  id: string,
  published: boolean,
): Promise<AcreditacionActionState> {
  await requireAcreditacionSession();
  if (!z.string().uuid().safeParse(id).success) {
    return { error: "Pago inválido." };
  }
  const db = getDb();
  const updated = await db
    .update(siteTramitePagos)
    .set({ published, updatedAt: new Date() })
    .where(eq(siteTramitePagos.id, id))
    .returning({ id: siteTramitePagos.id });
  if (updated.length === 0) return { error: "No se encontró el pago." };
  revalidateAcreditacion();
  return { ok: true };
}

export async function deletePagoAction(
  id: string,
): Promise<AcreditacionActionState> {
  await requireAcreditacionSession();
  if (!z.string().uuid().safeParse(id).success) {
    return { error: "Pago inválido." };
  }
  const db = getDb();
  const deleted = await db
    .delete(siteTramitePagos)
    .where(eq(siteTramitePagos.id, id))
    .returning({ id: siteTramitePagos.id });
  if (deleted.length === 0) return { error: "No se encontró el pago." };
  revalidateAcreditacion();
  return { ok: true };
}

export async function listProgramasForAdmin(): Promise<AcreditacionTramiteDTO[]> {
  await requireAcreditacionSession();
  return getDb().select({ id: siteTramites.id, slug: siteTramites.slug, title: siteTramites.title,
    summary: siteTramites.summary, imageUrl: siteTramites.imageUrl, published: siteTramites.published })
    .from(siteTramites).where(eq(siteTramites.kind, "pagos")).orderBy(desc(siteTramites.createdAt));
}

export async function deleteProgramaAction(id: string): Promise<AcreditacionActionState> {
  const session = await requireAcreditacionSession();
  if (!canDeletePrograma(session)) return { error: "Solo un administrador puede eliminar programas." };
  if (!z.string().uuid().safeParse(id).success) return { error: "Programa inválido." };
  try {
    // Scope the mutation to programs even if someone supplies the UUID of a trámite.
    // The foreign key deletes its accreditation records atomically with the program.
    const deleted = await getDb().delete(siteTramites)
      .where(and(eq(siteTramites.id, id), eq(siteTramites.kind, "pagos")))
      .returning({ id: siteTramites.id });
    if (!deleted.length) return { error: "No se encontró el programa. Actualizá la página." };
  } catch {
    return { error: "La base de datos no pudo eliminar el programa. Intentá nuevamente." };
  }
  // Best-effort cleanup after the database has confirmed deletion.
  await deleteObjectR2(siteTramiteR2Key(id));
  revalidateAcreditacion();
  return { ok: true };
}
