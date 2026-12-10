// Acceso a datos de los mensajes privados de Meta. Sin tests unitarios, como lib/messages/data.ts:
// las reglas que se pueden probar sin base están en ./cases. Los logs no llevan textos, nombres ni ids de personas.
import { and, asc, desc, eq, gte, isNull, lt, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  messageCaseEvents,
  messageCases,
  metaConversationDeletions,
  metaConversations,
  metaMessages,
  metaPages,
  socialAccountDocs,
  users,
} from "@/db/schema";
import { MESSAGE_STATUSES, type MessageStatus } from "@/lib/messages/workflow";
import { caseTextFor, echoClosesCase, inboundCaseAction, SEND_LOCK_MS, type OpenCase } from "./cases";
import { lookupParticipantName, type MetaPageInfo } from "./graph";
import { decryptSecret, encryptSecret, tokenKeyFromEnv } from "./token-crypto";
import { conversationUserId, type MetaMessageEvent } from "./webhook";

type MetaPlatform = "INSTAGRAM" | "FACEBOOK";
type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

function isMessageStatus(value: string): value is MessageStatus {
  return (MESSAGE_STATUSES as readonly string[]).includes(value);
}

function errorName(err: unknown): string {
  return err instanceof Error ? err.name : "desconocido";
}

/** El último caso sin responder de la conversación, bloqueado hasta el final de la transacción. */
async function lockOpenCase(tx: Tx, conversationId: string): Promise<OpenCase | null> {
  const [row] = await tx
    .select({ id: messageCases.id, status: messageCases.status, originalMessage: messageCases.originalMessage })
    .from(messageCases)
    .where(and(eq(messageCases.metaConversationId, conversationId), ne(messageCases.status, "responded")))
    .orderBy(desc(messageCases.createdAt), desc(messageCases.caseNumber))
    .limit(1)
    .for("update");
  if (!row || !isMessageStatus(row.status)) return null;
  return { id: row.id, status: row.status, originalMessage: row.originalMessage };
}

/**
 * Guarda o actualiza las Páginas conectadas. Cifra el token; si la Página ya tenía cuenta asociada, la conserva.
 * Si una cuenta de Instagram pasó a otra Página, primero se la quita a la Página anterior (ig_user_id es único).
 * Si no se pudo leer el Instagram de una Página (`igLookupFailed`), conserva el que tenía guardado.
 */
export async function upsertMetaPages(pages: (MetaPageInfo & { matchedAccountId: string | null })[], userId: string): Promise<void> {
  if (pages.length === 0) return;
  const key = tokenKeyFromEnv();
  const now = new Date();
  const toRow = (page: MetaPageInfo & { matchedAccountId: string | null }) => ({
    pageId: page.pageId,
    name: page.name,
    igUserId: page.igUserId,
    igUsername: page.igUsername,
    accountId: page.matchedAccountId,
    pageTokenEncrypted: encryptSecret(page.pageToken, key),
    connectedByUserId: userId,
    updatedAt: now,
  });
  const readRows = pages.filter((page) => !page.igLookupFailed).map(toRow);
  const keptRows = pages.filter((page) => page.igLookupFailed).map(toRow);
  const movedInstagram = pages.flatMap((page) =>
    page.igUserId ? [and(eq(metaPages.igUserId, page.igUserId), ne(metaPages.pageId, page.pageId))] : [],
  );
  const pageFields = {
    name: sql`excluded.name`,
    pageTokenEncrypted: sql`excluded.page_token_encrypted`,
    connectedByUserId: sql`excluded.connected_by_user_id`,
    updatedAt: sql`excluded.updated_at`,
    accountId: sql`COALESCE(${metaPages.accountId}, excluded.account_id)`,
  };
  await getDb().transaction(async (tx) => {
    if (movedInstagram.length > 0) {
      await tx
        .update(metaPages)
        .set({ igUserId: null, igUsername: null, updatedAt: now })
        .where(or(...movedInstagram));
    }
    if (readRows.length > 0) {
      await tx
        .insert(metaPages)
        .values(readRows)
        .onConflictDoUpdate({
          target: metaPages.pageId,
          set: { ...pageFields, igUserId: sql`excluded.ig_user_id`, igUsername: sql`excluded.ig_username` },
        });
    }
    // Sin poder leer su Instagram, la Página no lo pisa con NULL (una Página nueva queda sin Instagram).
    if (keptRows.length > 0) {
      await tx.insert(metaPages).values(keptRows).onConflictDoUpdate({ target: metaPages.pageId, set: pageFields });
    }
  });
}

/** Páginas para la pantalla de conexión, sin el token. */
export async function listMetaPagesForAdmin(): Promise<
  { pageId: string; name: string; igUsername: string | null; accountId: string | null; accountName: string | null; updatedAt: Date }[]
> {
  return getDb()
    .select({
      pageId: metaPages.pageId,
      name: metaPages.name,
      igUsername: metaPages.igUsername,
      accountId: metaPages.accountId,
      accountName: socialAccountDocs.name,
      updatedAt: metaPages.updatedAt,
    })
    .from(metaPages)
    .leftJoin(socialAccountDocs, eq(metaPages.accountId, socialAccountDocs.id))
    .orderBy(asc(metaPages.name));
}

/** Asocia la Página a una cuenta (o la deja sin asociar). `false` si no existe la Página o la cuenta. */
export async function setMetaPageAccount(pageId: string, accountId: string | null): Promise<boolean> {
  const db = getDb();
  if (accountId) {
    const [account] = await db.select({ id: socialAccountDocs.id }).from(socialAccountDocs).where(eq(socialAccountDocs.id, accountId)).limit(1);
    if (!account) return false;
  }
  const updated = await db
    .update(metaPages)
    .set({ accountId, updatedAt: new Date() })
    .where(eq(metaPages.pageId, pageId))
    .returning({ pageId: metaPages.pageId });
  return updated.length > 0;
}

/** El token cifrado de la Página, para suscribirla o darla de baja de los avisos. `null` si no existe. */
export async function getMetaPageEncryptedToken(pageId: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ encryptedToken: metaPages.pageTokenEncrypted })
    .from(metaPages)
    .where(eq(metaPages.pageId, pageId))
    .limit(1);
  return row?.encryptedToken ?? null;
}

/**
 * Guarda un mensaje del aviso de Meta y crea o actualiza su caso M, todo en una transacción.
 * La conversación queda bloqueada (FOR UPDATE) antes de mirar casos: dos avisos de la misma persona
 * se atienden uno después del otro. Un mensaje repetido (mismo id de Meta) no cambia nada.
 * Devuelve el id de la conversación cuando entró un mensaje nuevo de una persona sin nombre guardado.
 */
export async function ingestMessageEvent(event: MetaMessageEvent, now: Date): Promise<string | null> {
  return getDb().transaction(async (tx) => {
    const pageColumn = event.platform === "FACEBOOK" ? metaPages.pageId : metaPages.igUserId;
    const [page] = await tx
      .select({ pageId: metaPages.pageId, accountId: socialAccountDocs.id, accountSlug: socialAccountDocs.slug })
      .from(metaPages)
      .innerJoin(socialAccountDocs, eq(metaPages.accountId, socialAccountDocs.id))
      .where(eq(pageColumn, event.entryId))
      .limit(1);
    if (!page) {
      console.info("meta-webhook", { ignorado: "pagina-sin-cuenta" });
      return null;
    }

    const userId = conversationUserId(event);
    await tx
      .insert(metaConversations)
      .values({ pageId: page.pageId, platform: event.platform, userId })
      .onConflictDoNothing({ target: [metaConversations.pageId, metaConversations.platform, metaConversations.userId] });
    const [conversation] = await tx
      .select({
        id: metaConversations.id,
        userName: metaConversations.userName,
        lastInboundAt: metaConversations.lastInboundAt,
        sendingSince: metaConversations.sendingSince,
      })
      .from(metaConversations)
      .where(
        and(
          eq(metaConversations.pageId, page.pageId),
          eq(metaConversations.platform, event.platform),
          eq(metaConversations.userId, userId),
        ),
      )
      .limit(1)
      .for("update");
    // Solo pasa si se borró la conversación en el medio: el aviso falla y Meta lo reintenta.
    if (!conversation) throw new Error("Conversación de Meta no encontrada");

    const inserted = await tx
      .insert(metaMessages)
      .values({
        conversationId: conversation.id,
        metaMessageId: event.mid,
        direction: event.isEcho ? "out" : "in",
        text: event.text,
        attachments: event.attachments,
        sentAt: event.sentAt,
      })
      .onConflictDoNothing({ target: metaMessages.metaMessageId })
      .returning({ id: metaMessages.id });
    if (inserted.length === 0) return null;

    // Con un envío en curso, el caso abierto es el que se está respondiendo (lo cierra recordSentReply):
    // un mensaje nuevo de la persona va a otro caso y un eco no cierra nada.
    const sendInProgress =
      conversation.sendingSince !== null && now.getTime() - conversation.sendingSince.getTime() <= SEND_LOCK_MS;
    const openCase = sendInProgress ? null : await lockOpenCase(tx, conversation.id);

    if (event.isEcho) {
      const closes = echoClosesCase({
        insertedNew: true,
        openCase,
        sendingSince: conversation.sendingSince,
        now,
        echoSentAt: event.sentAt,
        lastInboundAt: conversation.lastInboundAt,
      });
      // El eco igual queda guardado y se ve en el hilo como "Enviado desde la red".
      if (openCase && closes) {
        const echoText = caseTextFor(event.text, event.attachments);
        await tx
          .update(messageCases)
          .set({
            status: "responded",
            replyText: sql`CASE WHEN coalesce(btrim(${messageCases.replyText}), '') = '' THEN ${echoText} ELSE ${messageCases.replyText} END`,
            metaSendError: null,
            updatedAt: now,
          })
          .where(eq(messageCases.id, openCase.id));
        await tx.insert(messageCaseEvents).values({ caseId: openCase.id, eventType: "responded_outside" });
      }
      return null;
    }

    if (!conversation.lastInboundAt || conversation.lastInboundAt < event.sentAt) {
      await tx.update(metaConversations).set({ lastInboundAt: event.sentAt }).where(eq(metaConversations.id, conversation.id));
    }

    const action = inboundCaseAction(openCase, caseTextFor(event.text, event.attachments));
    if (action.kind === "create") {
      const [created] = await tx
        .insert(messageCases)
        .values({
          accountId: page.accountId,
          platform: event.platform,
          socialUsername: conversation.userName ?? userId,
          areaSlug: page.accountSlug,
          originalMessage: action.originalMessage,
          metaConversationId: conversation.id,
        })
        .returning({ id: messageCases.id });
      await tx.insert(messageCaseEvents).values({ caseId: created.id, eventType: "meta_received" });
    } else {
      await tx
        .update(messageCases)
        .set({
          originalMessage: action.originalMessage,
          ...(action.clearWhatsappDraft ? { whatsappText: null } : {}),
          updatedAt: now,
        })
        .where(eq(messageCases.id, action.caseId));
      await tx.insert(messageCaseEvents).values({ caseId: action.caseId, eventType: "meta_appended" });
    }

    return conversation.userName ? null : conversation.id;
  });
}

/** Busca en Meta el nombre de cada persona y lo guarda. Una conversación que falla no frena a las demás. */
export async function fillSenderNames(conversationIds: string[]): Promise<void> {
  const db = getDb();
  for (const conversationId of new Set(conversationIds)) {
    try {
      const [row] = await db
        .select({
          pageId: metaConversations.pageId,
          platform: metaConversations.platform,
          userId: metaConversations.userId,
          userName: metaConversations.userName,
          encryptedToken: metaPages.pageTokenEncrypted,
        })
        .from(metaConversations)
        .innerJoin(metaPages, eq(metaConversations.pageId, metaPages.pageId))
        .where(eq(metaConversations.id, conversationId))
        .limit(1);
      if (!row || row.userName) continue;
      const pageToken = decryptSecret(row.encryptedToken, tokenKeyFromEnv());
      const name = await lookupParticipantName(fetch, row.pageId, pageToken, row.platform, row.userId);
      if (!name) continue;
      await db.transaction(async (tx) => {
        // Conversación primero, como en la ingesta; si otro ya guardó el nombre, no se toca nada.
        const [locked] = await tx
          .select({ userName: metaConversations.userName })
          .from(metaConversations)
          .where(eq(metaConversations.id, conversationId))
          .for("update");
        if (!locked || locked.userName) return;
        await tx.update(metaConversations).set({ userName: name }).where(eq(metaConversations.id, conversationId));
        await tx
          .update(messageCases)
          .set({ socialUsername: name, updatedAt: new Date() })
          .where(and(eq(messageCases.metaConversationId, conversationId), eq(messageCases.socialUsername, row.userId)));
      });
    } catch (err) {
      console.error("meta-nombres", { error: errorName(err) });
    }
  }
}

/** La conversación completa, en orden, para verla desde un caso. */
export async function getMetaThread(conversationId: string): Promise<{
  platform: MetaPlatform;
  userName: string | null;
  userId: string;
  pageId: string;
  messages: { direction: "in" | "out"; text: string | null; attachments: { type: string; url: string | null }[]; sentAt: Date; sentByName: string | null }[];
} | null> {
  const db = getDb();
  const [conversation] = await db
    .select({
      platform: metaConversations.platform,
      userName: metaConversations.userName,
      userId: metaConversations.userId,
      pageId: metaConversations.pageId,
    })
    .from(metaConversations)
    .where(eq(metaConversations.id, conversationId))
    .limit(1);
  if (!conversation) return null;
  const messages = await db
    .select({
      direction: metaMessages.direction,
      text: metaMessages.text,
      attachments: metaMessages.attachments,
      sentAt: metaMessages.sentAt,
      sentByName: sql<string | null>`coalesce(${users.displayName}, ${users.email})`,
    })
    .from(metaMessages)
    .leftJoin(users, eq(metaMessages.sentByUserId, users.id))
    .where(eq(metaMessages.conversationId, conversationId))
    .orderBy(asc(metaMessages.sentAt), asc(metaMessages.createdAt));
  return { ...conversation, messages };
}

/** Lo necesario para responder un caso por Meta. El token sale cifrado; `null` si el caso no llegó por Meta. */
export async function getCaseForSend(caseId: string): Promise<{
  caseId: string;
  status: string;
  replyText: string | null;
  conversationId: string;
  platform: MetaPlatform;
  userId: string;
  lastInboundAt: Date | null;
  pageId: string;
  encryptedToken: string;
} | null> {
  const [row] = await getDb()
    .select({
      caseId: messageCases.id,
      status: messageCases.status,
      replyText: messageCases.replyText,
      conversationId: metaConversations.id,
      platform: metaConversations.platform,
      userId: metaConversations.userId,
      lastInboundAt: metaConversations.lastInboundAt,
      pageId: metaPages.pageId,
      encryptedToken: metaPages.pageTokenEncrypted,
    })
    .from(messageCases)
    .innerJoin(metaConversations, eq(messageCases.metaConversationId, metaConversations.id))
    .innerJoin(metaPages, eq(metaConversations.pageId, metaPages.pageId))
    .where(eq(messageCases.id, caseId))
    .limit(1);
  return row ?? null;
}

/** Marca la conversación como "enviando". `false` si ya hay un envío en curso (de menos de SEND_LOCK_MS). */
export async function acquireSendLock(conversationId: string, now: Date): Promise<boolean> {
  const staleBefore = new Date(now.getTime() - SEND_LOCK_MS);
  const locked = await getDb()
    .update(metaConversations)
    .set({ sendingSince: now })
    .where(
      and(
        eq(metaConversations.id, conversationId),
        or(isNull(metaConversations.sendingSince), lt(metaConversations.sendingSince, staleBefore)),
      ),
    )
    .returning({ id: metaConversations.id });
  return locked.length > 0;
}

/** Libera el envío solo si sigue siendo el propio: `acquiredAt` es el mismo `now` que se pasó a `acquireSendLock`. */
export async function releaseSendLock(conversationId: string, acquiredAt: Date): Promise<void> {
  await getDb()
    .update(metaConversations)
    .set({ sendingSince: null })
    .where(and(eq(metaConversations.id, conversationId), eq(metaConversations.sendingSince, acquiredAt)));
}

/**
 * Registra la respuesta enviada y cierra el caso. Si el eco llegó antes, completa quién la envió.
 * Bloquea primero la conversación, en el mismo orden que la ingesta (conversación → mensaje → caso), para no trabarse con el eco.
 */
export async function recordSentReply(input: {
  caseId: string;
  conversationId: string;
  messageId: string;
  text: string;
  userId: string;
  sentAt: Date;
}): Promise<void> {
  await getDb().transaction(async (tx) => {
    await tx.select({ id: metaConversations.id }).from(metaConversations).where(eq(metaConversations.id, input.conversationId)).for("update");
    await tx
      .insert(metaMessages)
      .values({
        conversationId: input.conversationId,
        metaMessageId: input.messageId,
        direction: "out",
        text: input.text,
        sentAt: input.sentAt,
        sentByUserId: input.userId,
      })
      .onConflictDoUpdate({ target: metaMessages.metaMessageId, set: { sentByUserId: sql`excluded.sent_by_user_id` } });
    await tx
      .update(messageCases)
      .set({ status: "responded", metaSendError: null, updatedAt: new Date() })
      .where(eq(messageCases.id, input.caseId));
    await tx.insert(messageCaseEvents).values({ caseId: input.caseId, actorUserId: input.userId, eventType: "sent_to_meta" });
  });
}

/**
 * Los ids de Meta de los mensajes salientes sin autor guardados en la conversación con `sent_at` desde `since`
 * (el momento en que se tomó el bloqueo de envío). Se mira `sent_at`, la hora en que Meta registró el mensaje,
 * y no `created_at`: un eco viejo que llega tarde durante el bloqueo no cuenta. Solo lee; trae hasta 2,
 * lo justo para saber si hay exactamente uno.
 */
export async function listUnattributedOutboundSince(conversationId: string, since: Date): Promise<string[]> {
  const rows = await getDb()
    .select({ metaMessageId: metaMessages.metaMessageId })
    .from(metaMessages)
    .where(
      and(
        eq(metaMessages.conversationId, conversationId),
        eq(metaMessages.direction, "out"),
        isNull(metaMessages.sentByUserId),
        gte(metaMessages.sentAt, since),
      ),
    )
    .orderBy(asc(metaMessages.sentAt))
    .limit(2);
  return rows.map((row) => row.metaMessageId);
}

export async function recordSendFailure(caseId: string, userId: string, reason: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    await tx.update(messageCases).set({ metaSendError: reason, updatedAt: new Date() }).where(eq(messageCases.id, caseId));
    await tx.insert(messageCaseEvents).values({ caseId, actorUserId: userId, eventType: "meta_send_failed", detail: reason });
  });
}

/**
 * Borra la conversación con sus mensajes y casos M (en cascada) y deja registro de quién la borró.
 * La cuenta del registro es la del caso más reciente; sin casos, la de la Página.
 */
export async function deleteMetaConversation(conversationId: string, userId: string): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    const [conversation] = await tx
      .select({ platform: metaConversations.platform, pageAccountId: metaPages.accountId })
      .from(metaConversations)
      .innerJoin(metaPages, eq(metaConversations.pageId, metaPages.pageId))
      .where(eq(metaConversations.id, conversationId))
      .limit(1)
      .for("update", { of: metaConversations });
    if (!conversation) return false;
    const [lastCase] = await tx
      .select({ accountId: messageCases.accountId })
      .from(messageCases)
      .where(eq(messageCases.metaConversationId, conversationId))
      .orderBy(desc(messageCases.createdAt), desc(messageCases.caseNumber))
      .limit(1);
    const [counted] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(metaMessages)
      .where(eq(metaMessages.conversationId, conversationId));
    await tx.insert(metaConversationDeletions).values({
      accountId: lastCase?.accountId ?? conversation.pageAccountId,
      platform: conversation.platform,
      messageCount: counted?.count ?? 0,
      deletedByUserId: userId,
    });
    await tx.delete(metaConversations).where(eq(metaConversations.id, conversationId));
    return true;
  });
}
