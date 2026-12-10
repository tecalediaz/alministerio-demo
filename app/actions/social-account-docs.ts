"use server";

import { asc, eq, ilike, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notifyPublicSite } from "@/lib/public-site-revalidate";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { socialAccountDocs } from "@/db/schema";
import {
  canAccessAccountsDataTable,
  canAccessPortfoliosArea,
  canManageSocialAccountDocs,
  type Role,
} from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { hasValidAccountsGate } from "@/lib/auth/accounts-gate";
import {
  emptyStructuredSocialAccountDoc,
  structuredSocialAccountDocSchema,
  type StructuredSocialAccountDoc,
} from "@/lib/social-account-doc/schema";
import { coerceDisplayDoc } from "@/lib/social-account-doc/coerce-display";
import { isReservedSlug, slugifyAccountName } from "@/lib/social-account-doc/slug";

async function requireAdminSession() {
  const session = await getSession();
  if (!session) return null;
  if (!canManageSocialAccountDocs(session)) return null;
  if (!(await hasValidAccountsGate(session.sub))) return null;
  return session;
}

async function requireEditorOrAdminForDataTable() {
  const session = await getSession();
  if (!session) return null;
  if (!canAccessAccountsDataTable(session)) return null;
  if (!(await hasValidAccountsGate(session.sub))) return null;
  return session;
}

async function insertNewSocialAccountDoc(
  session: { sub: string },
  name: string,
): Promise<{ ok: true; id: string; slug: string; name: string } | { error: string }> {
  if (!name) return { error: "El nombre es obligatorio." };
  if (name.length > 200) return { error: "El nombre es demasiado largo." };

  const db = getDb();
  const baseSlug = slugifyAccountName(name) || "cuenta";
  let slug = `${baseSlug}-${Date.now()}`;
  for (let n = 0; n < 1000; n++) {
    const candidate = n === 0 ? baseSlug : `${baseSlug}-${n}`;
    if (isReservedSlug(candidate)) continue;
    const [existing] = await db
      .select({ id: socialAccountDocs.id })
      .from(socialAccountDocs)
      .where(eq(socialAccountDocs.slug, candidate))
      .limit(1);
    if (!existing) {
      slug = candidate;
      break;
    }
  }

  const emptyDoc = emptyStructuredSocialAccountDoc();
  const [inserted] = await db
    .insert(socialAccountDocs)
    .values({
      slug,
      name,
      rawInput: null,
      structuredDoc: emptyDoc as unknown as Record<string, unknown>,
      createdByUserId: session.sub,
    })
    .returning({
      id: socialAccountDocs.id,
      slug: socialAccountDocs.slug,
      name: socialAccountDocs.name,
    });

  if (!inserted) return { error: "No se pudo crear la cuenta." };

  revalidatePath("/accounts");
  revalidatePath("/accounts/tabla");
  notifyPublicSite();
  return { ok: true, id: inserted.id, slug: inserted.slug, name: inserted.name };
}

export async function createSocialAccountDocAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error: string } | void> {
  const session = await requireAdminSession();
  if (!session) return { error: "Sin permiso." };
  const name = String(formData.get("name") ?? "").trim();
  const res = await insertNewSocialAccountDoc(session, name);
  if ("error" in res) return { error: res.error };
  redirect("/accounts/tabla");
}

/** Creación desde el cliente sin `redirect` (navegación inmediata con `router.push`). */
export async function createSocialAccountDocClientAction(
  name: string,
): Promise<{ ok: true; id: string; slug: string; name: string } | { error: string }> {
  const session = await requireAdminSession();
  if (!session) return { error: "Sin permiso." };
  return insertNewSocialAccountDoc(session, name.trim());
}

export async function saveSocialAccountStructuredAction(input: {
  slug: string;
  doc: unknown;
  /** Notas del panel admin: se persisten junto al documento estructurado. */
  rawInput?: string | null;
}): Promise<{ ok: true } | { error: string }> {
  const session = await requireAdminSession();
  if (!session) return { error: "Sin permiso" };
  const slug = input.slug.trim();
  if (!slug) return { error: "Slug inválido" };
  const parsed = structuredSocialAccountDocSchema.safeParse(input.doc);
  if (!parsed.success) return { error: "Documento inválido" };

  const db = getDb();
  const [row] = await db
    .select({ id: socialAccountDocs.id })
    .from(socialAccountDocs)
    .where(eq(socialAccountDocs.slug, slug))
    .limit(1);
  if (!row) return { error: "Cuenta no encontrada" };

  await db
    .update(socialAccountDocs)
    .set({
      structuredDoc: parsed.data as unknown as Record<string, unknown>,
      ...(input.rawInput !== undefined ? { rawInput: input.rawInput } : {}),
      updatedAt: new Date(),
    })
    .where(eq(socialAccountDocs.slug, slug));

  revalidatePath("/accounts");
  revalidatePath("/accounts/tabla");
  notifyPublicSite();
  return { ok: true };
}

export async function updateSocialAccountNameAction(input: {
  slug: string;
  name: string;
}): Promise<{ ok: true } | { error: string }> {
  const session = await requireAdminSession();
  if (!session) return { error: "Sin permiso" };
  const slug = input.slug.trim();
  if (!slug) return { error: "Slug inválido" };
  const name = input.name.trim();
  if (!name) return { error: "El nombre es obligatorio" };
  if (name.length > 200) return { error: "El nombre es demasiado largo" };

  const db = getDb();
  const [row] = await db
    .select({ id: socialAccountDocs.id })
    .from(socialAccountDocs)
    .where(eq(socialAccountDocs.slug, slug))
    .limit(1);
  if (!row) return { error: "Cuenta no encontrada" };

  await db
    .update(socialAccountDocs)
    .set({ name, updatedAt: new Date() })
    .where(eq(socialAccountDocs.slug, slug));

  revalidatePath("/accounts");
  revalidatePath("/accounts/tabla");
  notifyPublicSite();
  return { ok: true };
}

/** Fila para la vista tabular global (editor+): documento coercido para mostrar. */
export type SocialAccountDataTableRow = {
  id: string;
  slug: string;
  name: string;
  updatedAt: Date;
  doc: StructuredSocialAccountDoc;
};

export async function listSocialAccountsForDataTable(): Promise<
  SocialAccountDataTableRow[]
> {
  const session = await requireEditorOrAdminForDataTable();
  if (!session) return [];

  const db = getDb();
  const rows = await db
    .select({
      id: socialAccountDocs.id,
      slug: socialAccountDocs.slug,
      name: socialAccountDocs.name,
      updatedAt: socialAccountDocs.updatedAt,
      structuredDoc: socialAccountDocs.structuredDoc,
      rawInput: socialAccountDocs.rawInput,
    })
    .from(socialAccountDocs)
    .orderBy(asc(socialAccountDocs.name));

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    updatedAt: r.updatedAt,
    doc: coerceDisplayDoc(r.name, r.rawInput, r.structuredDoc),
  }));
}

/** Una sola cuenta para la vista tabular filtrada (/accounts/tabla/[id]). */
export async function getSocialAccountForDataTableById(
  id: string,
): Promise<SocialAccountDataTableRow | null> {
  const session = await requireEditorOrAdminForDataTable();
  if (!session) return null;

  const db = getDb();
  const [r] = await db
    .select({
      id: socialAccountDocs.id,
      slug: socialAccountDocs.slug,
      name: socialAccountDocs.name,
      updatedAt: socialAccountDocs.updatedAt,
      structuredDoc: socialAccountDocs.structuredDoc,
      rawInput: socialAccountDocs.rawInput,
    })
    .from(socialAccountDocs)
    .where(eq(socialAccountDocs.id, id))
    .limit(1);

  if (!r) return null;
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    updatedAt: r.updatedAt,
    doc: coerceDisplayDoc(r.name, r.rawInput, r.structuredDoc),
  };
}

export type SocialAccountListRow = {
  id: string;
  slug: string;
  name: string;
  updatedAt: Date;
};

export async function listSocialAccountDocsForPage(
  q: string | undefined,
): Promise<SocialAccountListRow[]> {
  const session = await getSession();
  if (!session) return [];
  if (!canAccessPortfoliosArea(session)) return [];
  if (!(await hasValidAccountsGate(session.sub))) return [];

  const db = getDb();
  const term = q?.trim();
  if (!term) {
    return db
      .select({
        id: socialAccountDocs.id,
        slug: socialAccountDocs.slug,
        name: socialAccountDocs.name,
        updatedAt: socialAccountDocs.updatedAt,
      })
      .from(socialAccountDocs)
      .orderBy(asc(socialAccountDocs.name));
  }
  const pattern = `%${term.replace(/%/g, "\\%").replace(/_/g, "\\_")}%`;
  return db
    .select({
      id: socialAccountDocs.id,
      slug: socialAccountDocs.slug,
      name: socialAccountDocs.name,
      updatedAt: socialAccountDocs.updatedAt,
    })
    .from(socialAccountDocs)
    .where(
      or(
        ilike(socialAccountDocs.name, pattern),
        ilike(socialAccountDocs.slug, pattern),
        sql`COALESCE(${socialAccountDocs.rawInput}, '') ILIKE ${pattern}`,
        sql`${socialAccountDocs.structuredDoc}::text ILIKE ${pattern}`,
      ),
    )
    .orderBy(asc(socialAccountDocs.name));
}
