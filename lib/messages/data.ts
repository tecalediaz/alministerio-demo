import { and, asc, desc, eq, gte, ilike, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { messageCaseScreenshots, messageCases, metaConversations, socialAccountDocs, users } from "@/db/schema";
import type { BoardRow, MessageUser } from "./board-row";
import { MESSAGE_PLATFORMS, type MessagePlatform } from "./workflow";

function isoOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Columnas de la bandeja. La fecha de derivación sale del historial y solo cuenta si el caso sigue derivado. */
function boardColumns() {
  return {
    id: messageCases.id,
    caseNumber: messageCases.caseNumber,
    accountId: messageCases.accountId,
    platform: messageCases.platform,
    socialUsername: messageCases.socialUsername,
    originalMessage: messageCases.originalMessage,
    whatsappText: messageCases.whatsappText,
    replyText: messageCases.replyText,
    status: messageCases.status,
    metaSendError: messageCases.metaSendError,
    assignedToUserId: messageCases.assignedToUserId,
    createdAt: messageCases.createdAt,
    createdByName: users.displayName,
    createdByEmail: users.email,
    hasScreenshot: sql<boolean>`${messageCaseScreenshots.caseId} IS NOT NULL`,
    derivedAt: sql<unknown>`CASE WHEN ${messageCases.status} = 'sent_to_area' THEN (
      SELECT max(e.created_at) FROM message_case_events e WHERE e.case_id = ${messageCases.id} AND e.event_type = 'sent_to_area'
    ) END`,
    metaConversationId: metaConversations.id,
    metaPlatform: metaConversations.platform,
    metaPageId: metaConversations.pageId,
    metaLastInboundAt: metaConversations.lastInboundAt,
  };
}

function boardQuery(where: SQL | undefined) {
  return getDb().select(boardColumns()).from(messageCases)
    .leftJoin(messageCaseScreenshots, eq(messageCases.id, messageCaseScreenshots.caseId))
    .leftJoin(users, eq(messageCases.createdByUserId, users.id))
    .leftJoin(metaConversations, eq(messageCases.metaConversationId, metaConversations.id))
    .where(where);
}

type BoardDbRow = Awaited<ReturnType<typeof boardQuery>>[number];

export function toBoardRow(row: BoardDbRow): BoardRow {
  const { metaConversationId, metaPlatform, metaPageId, metaLastInboundAt, metaSendError, derivedAt, createdAt, ...rest } = row;
  return {
    ...rest,
    createdAt: createdAt.toISOString(),
    derivedAt: isoOrNull(derivedAt),
    meta: metaConversationId && metaPlatform && metaPageId ? {
      conversationId: metaConversationId,
      platform: metaPlatform,
      pageId: metaPageId,
      lastInboundAt: metaLastInboundAt?.toISOString() ?? null,
      sendError: metaSendError,
    } : null,
  };
}

/**
 * La bandeja al abrir: todas las pendientes (sin respuesta y listas sin enviar) y las enviadas que cambiaron
 * desde `sentSince`. `includeId` suma un caso puntual (el que se abre con `?abrir=`) aunque sea más viejo.
 */
export async function listBoardMessageCases(sentSince: Date, includeId?: string): Promise<BoardRow[]> {
  const window = or(ne(messageCases.status, "responded"), gte(messageCases.updatedAt, sentSince));
  const rows = await boardQuery(includeId ? or(window, eq(messageCases.id, includeId)) : window)
    .orderBy(desc(messageCases.createdAt), desc(messageCases.caseNumber));
  return rows.map(toBoardRow);
}

export const OLDER_SENT_PAGE = 50;

/**
 * Enviadas que quedaron fuera de la bandeja (sin cambios desde `sentBefore`), de a `OLDER_SENT_PAGE`,
 * de la más nueva a la más vieja (por número de caso). `beforeCaseNumber` es el último caso ya cargado.
 */
export async function listOlderSentMessageCases(filters: {
  sentBefore: Date;
  accountId?: string;
  query?: string;
  from?: Date;
  to?: Date;
  beforeCaseNumber?: number;
}): Promise<{ rows: BoardRow[]; hasMore: boolean }> {
  const clauses: SQL[] = [eq(messageCases.status, "responded"), lt(messageCases.updatedAt, filters.sentBefore)];
  if (filters.accountId) clauses.push(eq(messageCases.accountId, filters.accountId));
  if (filters.from) clauses.push(gte(messageCases.createdAt, filters.from));
  if (filters.to) clauses.push(lt(messageCases.createdAt, filters.to));
  if (filters.beforeCaseNumber !== undefined) clauses.push(lt(messageCases.caseNumber, filters.beforeCaseNumber));
  const query = filters.query?.trim();
  if (query) {
    const number = /^m-?(\d{1,9})$/i.exec(query)?.[1];
    if (number) clauses.push(eq(messageCases.caseNumber, Number(number)));
    else {
      const pattern = `%${query.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
      clauses.push(or(
        ilike(messageCases.socialUsername, pattern),
        ilike(messageCases.originalMessage, pattern),
        ilike(messageCases.replyText, pattern),
      )!);
    }
  }
  const rows = await boardQuery(and(...clauses))
    .orderBy(desc(messageCases.caseNumber))
    .limit(OLDER_SENT_PAGE + 1);
  return { rows: rows.slice(0, OLDER_SENT_PAGE).map(toBoardRow), hasMore: rows.length > OLDER_SENT_PAGE };
}

/**
 * Huella liviana de la bandeja: cantidad de casos y último cambio. Si no cambió, no hace falta recargar.
 * Los casos nuevos, las respuestas, los envíos y los borrados la cambian.
 */
export async function messageBoardFingerprint(): Promise<string> {
  const result = await getDb().execute<{ total: number; last: unknown }>(sql`
    SELECT count(*)::int AS total, max(${messageCases.updatedAt}) AS last FROM ${messageCases}
  `);
  const row = result.rows[0];
  return `${Number(row?.total ?? 0)}:${isoOrNull(row?.last) ?? "-"}`;
}

export async function messageCaseExists(id: string) {
  const [row] = await getDb().select({ id: messageCases.id }).from(messageCases).where(eq(messageCases.id, id)).limit(1);
  return Boolean(row);
}

/** Cuentas con su ficha completa: solo para el servidor (asociar Páginas de Meta). */
export async function listMessageAccounts() {
  return getDb().select({ id: socialAccountDocs.id, slug: socialAccountDocs.slug, name: socialAccountDocs.name, structuredDoc: socialAccountDocs.structuredDoc })
    .from(socialAccountDocs).orderBy(asc(socialAccountDocs.name));
}

/** Cuentas para la bandeja: solo las redes configuradas, sin traer la ficha (que tiene credenciales). */
export async function listMessageAccountPlatforms(): Promise<{ id: string; slug: string; name: string; platforms: MessagePlatform[] }[]> {
  const rows = await getDb().select({
    id: socialAccountDocs.id,
    slug: socialAccountDocs.slug,
    name: socialAccountDocs.name,
    platforms: sql<unknown>`(
      SELECT coalesce(jsonb_agg(DISTINCT n->>'platform'), '[]'::jsonb)
      FROM jsonb_array_elements(
        CASE WHEN jsonb_typeof(${socialAccountDocs.structuredDoc}->'socialNetworks') = 'array'
          THEN ${socialAccountDocs.structuredDoc}->'socialNetworks' ELSE '[]'::jsonb END
      ) AS n
    )`,
  }).from(socialAccountDocs).orderBy(asc(socialAccountDocs.name));
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    // En el orden de siempre (Instagram, Facebook, X, TikTok) y solo las redes que la bandeja conoce.
    platforms: MESSAGE_PLATFORMS.filter((platform) => Array.isArray(row.platforms) && row.platforms.includes(platform)),
  }));
}

/** Personas que pueden tomar casos de Mensajes (las mismas que acepta `assignMessageAction`). */
export async function listCommunicationUsers(): Promise<MessageUser[]> {
  const rows = await getDb().select({ id: users.id, displayName: users.displayName, email: users.email })
    .from(users)
    .where(and(eq(users.registrationStatus, "approved"), or(eq(users.appRole, "redes_sistemas"), eq(users.appRole, "admin"))))
    .orderBy(asc(users.displayName), asc(users.email));
  return rows.map((row) => ({ id: row.id, name: row.displayName?.trim() || row.email }));
}
