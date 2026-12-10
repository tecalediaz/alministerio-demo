import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { messageCaseEvents, messageCaseScreenshots, messageCases, metaConversations, socialAccountDocs, users } from "@/db/schema";
import { messageFilterStatuses, type MessageFilter } from "./workflow";

export async function listMessageCases(filters: { filter: MessageFilter; areaSlug?: string; query?: string; page: number }) {
  const clauses = [];
  const statuses = messageFilterStatuses(filters.filter);
  if (statuses) clauses.push(inArray(messageCases.status, statuses));
  if (filters.areaSlug) clauses.push(eq(messageCases.areaSlug, filters.areaSlug));
  if (filters.query) {
    const q = `%${filters.query.replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
    clauses.push(or(ilike(messageCases.socialUsername, q), ilike(messageCases.originalMessage, q))!);
  }
  return getDb().select({
    id: messageCases.id,
    caseNumber: messageCases.caseNumber,
    platform: messageCases.platform,
    socialUsername: messageCases.socialUsername,
    areaSlug: messageCases.areaSlug,
    originalMessage: messageCases.originalMessage,
    whatsappText: messageCases.whatsappText,
    replyText: messageCases.replyText,
    status: messageCases.status,
    accountName: socialAccountDocs.name,
    createdAt: messageCases.createdAt,
    updatedAt: messageCases.updatedAt,
  }).from(messageCases)
    .innerJoin(socialAccountDocs, eq(messageCases.accountId, socialAccountDocs.id))
    .where(clauses.length ? and(...clauses) : undefined)
    .orderBy(desc(messageCases.createdAt), desc(messageCases.caseNumber))
    .limit(51).offset((filters.page - 1) * 50);
}

/** La bandeja simple muestra cada cuenta, aun cuando todavía no tiene consultas. Los casos de Meta traen su conversación. */
export async function listAllMessageCases() {
  return getDb().select({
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
    createdAt: messageCases.createdAt,
    createdByName: users.displayName,
    createdByEmail: users.email,
    hasScreenshot: sql<boolean>`${messageCaseScreenshots.caseId} IS NOT NULL`,
    metaConversationId: metaConversations.id,
    metaPlatform: metaConversations.platform,
    metaPageId: metaConversations.pageId,
    metaLastInboundAt: metaConversations.lastInboundAt,
  }).from(messageCases)
    .leftJoin(messageCaseScreenshots, eq(messageCases.id, messageCaseScreenshots.caseId))
    .leftJoin(users, eq(messageCases.createdByUserId, users.id))
    .leftJoin(metaConversations, eq(messageCases.metaConversationId, metaConversations.id))
    .orderBy(desc(messageCases.createdAt), desc(messageCases.caseNumber));
}

export async function getMessageCase(id: string) {
  const [row] = await getDb().select({
    case: messageCases,
    accountName: socialAccountDocs.name,
  }).from(messageCases)
    .innerJoin(socialAccountDocs, eq(messageCases.accountId, socialAccountDocs.id))
    .where(eq(messageCases.id, id)).limit(1);
  if (!row) return null;
  const [events, screenshot] = await Promise.all([
    getDb().select({
      id: messageCaseEvents.id,
      eventType: messageCaseEvents.eventType,
      detail: messageCaseEvents.detail,
      createdAt: messageCaseEvents.createdAt,
      actorName: users.displayName,
    }).from(messageCaseEvents)
      .leftJoin(users, eq(messageCaseEvents.actorUserId, users.id))
      .where(eq(messageCaseEvents.caseId, id))
      .orderBy(asc(messageCaseEvents.createdAt)),
    getDb().select({ caseId: messageCaseScreenshots.caseId }).from(messageCaseScreenshots)
      .where(eq(messageCaseScreenshots.caseId, id)).limit(1),
  ]);
  return { ...row, events, hasScreenshot: Boolean(screenshot[0]) };
}

export async function messageCaseExists(id: string) {
  const [row] = await getDb().select({ id: messageCases.id }).from(messageCases).where(eq(messageCases.id, id)).limit(1);
  return Boolean(row);
}

export async function listMessageAccounts() {
  return getDb().select({ id: socialAccountDocs.id, slug: socialAccountDocs.slug, name: socialAccountDocs.name, structuredDoc: socialAccountDocs.structuredDoc })
    .from(socialAccountDocs).orderBy(asc(socialAccountDocs.name));
}

export async function listCommunicationUsers() {
  return getDb().select({ id: users.id, displayName: users.displayName, email: users.email })
    .from(users)
    .where(and(eq(users.registrationStatus, "approved"), or(eq(users.appRole, "redes_sistemas"), eq(users.appRole, "admin"))))
    .orderBy(asc(users.displayName), asc(users.email));
}

export async function listMessageAreas() {
  return getDb().select({ slug: socialAccountDocs.slug, name: socialAccountDocs.name })
    .from(socialAccountDocs).orderBy(asc(socialAccountDocs.name));
}
