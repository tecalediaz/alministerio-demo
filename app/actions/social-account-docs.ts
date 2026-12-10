"use server";

import { and, asc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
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
  parseStructuredDoc,
  structuredSocialAccountDocInputSchema,
} from "@/lib/social-account-doc/schema";
import { passwordVaultKey, type ClientAccountDoc } from "@/lib/social-account-doc/client-doc";
import { coerceDisplayDoc } from "@/lib/social-account-doc/coerce-display";
import { accountsSecretsKeyFromEnv, decryptAccountPassword } from "@/lib/social-account-doc/password-crypto";
import { findStoredPassword, mergeDocForStorage, toClientDoc } from "@/lib/social-account-doc/secrets";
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

const CONFLICT_ERROR = "Otra persona cambió esta cuenta. Recargá para ver los cambios.";

/**
 * Edición simultánea: el navegador manda el `updatedAt` que vio (ISO, milisegundos) y el
 * UPDATE solo aplica si la fila sigue en esa versión. Postgres guarda microsegundos y JS
 * milisegundos, así que se compara con una ventana de ±1 ms en vez de igualdad exacta, y
 * cada guardado avanza la versión al menos 2 ms (aunque el reloj del servidor ande atrás),
 * para que una versión nueva nunca caiga dentro de la ventana de la anterior.
 */
function parseExpectedVersion(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function atVersion(expectedIso: string) {
  return sql`${socialAccountDocs.updatedAt} > ${expectedIso}::timestamptz - interval '1 millisecond' AND ${socialAccountDocs.updatedAt} < ${expectedIso}::timestamptz + interval '1 millisecond'`;
}

const nextVersion = sql`greatest(now(), ${socialAccountDocs.updatedAt} + interval '2 milliseconds')`;

function secretsKeyOrError(): { key: Buffer | null } | { error: string } {
  try {
    return { key: accountsSecretsKeyFromEnv() };
  } catch {
    console.error("[cuentas] ACCOUNTS_SECRETS_KEY está mal configurada (tiene que ser base64 de 32 bytes).");
    return { error: "La clave de cifrado del servidor está mal configurada. Avisale a quien administra el panel." };
  }
}

export async function saveSocialAccountStructuredAction(input: {
  slug: string;
  doc: unknown;
  /** `updatedAt` (ISO) de la versión que se editó. */
  expectedUpdatedAt: string;
  /** Notas del panel admin: se persisten junto al documento estructurado. */
  rawInput?: string | null;
}): Promise<{ ok: true; updatedAt: string; doc: ClientAccountDoc } | { error: string; conflict?: true }> {
  const session = await requireAdminSession();
  if (!session) return { error: "Sin permiso" };
  const slug = input.slug.trim();
  if (!slug) return { error: "Slug inválido" };
  const expected = parseExpectedVersion(input.expectedUpdatedAt);
  if (!expected) return { error: CONFLICT_ERROR, conflict: true };
  const parsed = structuredSocialAccountDocInputSchema.safeParse(input.doc);
  if (!parsed.success) {
    const custom = parsed.error.issues.find((issue) => issue.code === "custom");
    return { error: custom?.message ?? "Documento inválido" };
  }
  const secrets = secretsKeyOrError();
  if ("error" in secrets) return { error: secrets.error };

  const db = getDb();
  const [row] = await db
    .select({
      id: socialAccountDocs.id,
      name: socialAccountDocs.name,
      rawInput: socialAccountDocs.rawInput,
      structuredDoc: socialAccountDocs.structuredDoc,
    })
    .from(socialAccountDocs)
    .where(eq(socialAccountDocs.slug, slug))
    .limit(1);
  if (!row) return { error: "Cuenta no encontrada" };

  const merged = mergeDocForStorage(row.id, parsed.data, parseStructuredDoc(row.structuredDoc), secrets.key);
  if (!merged.ok) return { error: CONFLICT_ERROR, conflict: true };

  const [updated] = await db
    .update(socialAccountDocs)
    .set({
      structuredDoc: merged.doc as unknown as Record<string, unknown>,
      ...(input.rawInput !== undefined ? { rawInput: input.rawInput } : {}),
      updatedAt: nextVersion,
    })
    .where(and(eq(socialAccountDocs.slug, slug), atVersion(expected)))
    .returning({ updatedAt: socialAccountDocs.updatedAt });
  if (!updated) return { error: CONFLICT_ERROR, conflict: true };

  revalidatePath("/accounts");
  revalidatePath("/accounts/tabla");
  notifyPublicSite();
  const rawInput = input.rawInput !== undefined ? input.rawInput : row.rawInput;
  return {
    ok: true,
    updatedAt: updated.updatedAt.toISOString(),
    doc: toClientDoc(row.id, coerceDisplayDoc(row.name, rawInput, merged.doc)),
  };
}

export async function updateSocialAccountNameAction(input: {
  slug: string;
  name: string;
  /** `updatedAt` (ISO) de la versión que se editó. */
  expectedUpdatedAt: string;
}): Promise<{ ok: true; updatedAt: string } | { error: string; conflict?: true }> {
  const session = await requireAdminSession();
  if (!session) return { error: "Sin permiso" };
  const slug = input.slug.trim();
  if (!slug) return { error: "Slug inválido" };
  const name = input.name.trim();
  if (!name) return { error: "El nombre es obligatorio" };
  if (name.length > 200) return { error: "El nombre es demasiado largo" };
  const expected = parseExpectedVersion(input.expectedUpdatedAt);
  if (!expected) return { error: CONFLICT_ERROR, conflict: true };

  const db = getDb();
  const [row] = await db
    .select({ id: socialAccountDocs.id })
    .from(socialAccountDocs)
    .where(eq(socialAccountDocs.slug, slug))
    .limit(1);
  if (!row) return { error: "Cuenta no encontrada" };

  const [updated] = await db
    .update(socialAccountDocs)
    .set({ name, updatedAt: nextVersion })
    .where(and(eq(socialAccountDocs.slug, slug), atVersion(expected)))
    .returning({ updatedAt: socialAccountDocs.updatedAt });
  if (!updated) return { error: CONFLICT_ERROR, conflict: true };

  revalidatePath("/accounts");
  revalidatePath("/accounts/tabla");
  notifyPublicSite();
  return { ok: true, updatedAt: updated.updatedAt.toISOString() };
}

const revealInputSchema = z.object({
  items: z
    .array(z.object({ accountId: z.string().uuid(), passwordRef: z.string().min(1).max(64) }))
    .min(1)
    .max(500),
  reason: z.enum(["ver", "copiar"]),
});

/**
 * Devuelve contraseñas guardadas, de a una o todas las de la tabla ("Mostrar contraseñas").
 * Vuelve a verificar sesión, permiso de la tabla y código de Cuentas, y deja en el log del
 * servidor quién pidió qué cuenta y red (nunca la contraseña).
 */
export async function revealSocialAccountPasswordsAction(input: {
  items: { accountId: string; passwordRef: string }[];
  reason: "ver" | "copiar";
}): Promise<{ ok: true; passwords: Record<string, string>; missing: number } | { error: string }> {
  const session = await requireEditorOrAdminForDataTable();
  if (!session) return { error: "Sin permiso. Volvé a ingresar el código de Cuentas." };
  const parsed = revealInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Pedido inválido" };
  const secrets = secretsKeyOrError();
  const key = "error" in secrets ? null : secrets.key;

  const ids = [...new Set(parsed.data.items.map((item) => item.accountId))];
  const rows = await getDb()
    .select({ id: socialAccountDocs.id, structuredDoc: socialAccountDocs.structuredDoc })
    .from(socialAccountDocs)
    .where(inArray(socialAccountDocs.id, ids));
  const docs = new Map(rows.map((row) => [row.id, parseStructuredDoc(row.structuredDoc)]));

  const passwords: Record<string, string> = {};
  let missing = 0;
  for (const { accountId, passwordRef } of parsed.data.items) {
    const found = findStoredPassword(accountId, docs.get(accountId) ?? null, passwordRef);
    if (!found) {
      missing++;
      continue;
    }
    try {
      passwords[passwordVaultKey(accountId, passwordRef)] = decryptAccountPassword(found.stored, key);
      console.info(
        `[cuentas] contraseña ${parsed.data.reason === "copiar" ? "copiada" : "mostrada"}`,
        JSON.stringify({ usuario: session.sub, correo: session.email, cuenta: accountId, red: found.platform }),
      );
    } catch (error) {
      missing++;
      console.error(
        "[cuentas] no se pudo descifrar una contraseña",
        JSON.stringify({ cuenta: accountId, red: found.platform, motivo: error instanceof Error ? error.message : "desconocido" }),
      );
    }
  }
  return { ok: true, passwords, missing };
}

/** Fila para la vista tabular global (editor+): documento coercido para mostrar, sin contraseñas. */
export type SocialAccountDataTableRow = {
  id: string;
  slug: string;
  name: string;
  updatedAt: Date;
  doc: ClientAccountDoc;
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
    doc: toClientDoc(r.id, coerceDisplayDoc(r.name, r.rawInput, r.structuredDoc)),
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
    doc: toClientDoc(r.id, coerceDisplayDoc(r.name, r.rawInput, r.structuredDoc)),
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
        /* Busca en el documento sin las contraseñas de las redes. */
        sql`(${socialAccountDocs.structuredDoc} - 'socialNetworks')::text ILIKE ${pattern}`,
        sql`EXISTS (
          SELECT 1 FROM jsonb_array_elements(
            CASE WHEN jsonb_typeof(${socialAccountDocs.structuredDoc} -> 'socialNetworks') = 'array'
              THEN ${socialAccountDocs.structuredDoc} -> 'socialNetworks' ELSE '[]'::jsonb END
          ) AS network
          WHERE (CASE WHEN jsonb_typeof(network) = 'object' THEN network - 'password' ELSE network END)::text ILIKE ${pattern}
        )`,
      ),
    )
    .orderBy(asc(socialAccountDocs.name));
}
