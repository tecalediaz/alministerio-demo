import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { INSTAGRAM_WINDOW_MS } from "@/lib/meta/cases";

export type MessageHomeSummary = {
  unanswered: number;
  ready: number;
  /** Casos de Instagram pendientes con la ventana de 24 h todavía abierta: los más cercanos a vencer primero. */
  instagramOpen: number;
  instagramSoon: { id: string; caseNumber: number; socialUsername: string; lastInboundAt: Date }[];
};

function toNumber(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

/** Pendientes de Mensajes para Inicio: dos conteos y los casos de Instagram que vencen antes. */
export async function loadMessageHomeSummary(now: Date, soonLimit = 5): Promise<MessageHomeSummary> {
  const db = getDb();
  const windowStart = new Date(now.getTime() - INSTAGRAM_WINDOW_MS);
  const counts = await db.execute<{ unanswered: number; ready: number; instagram_open: number }>(sql`
    SELECT
      count(*) FILTER (WHERE c.status <> 'responded' AND coalesce(btrim(c.reply_text), '') = '')::int AS unanswered,
      count(*) FILTER (WHERE c.status <> 'responded' AND coalesce(btrim(c.reply_text), '') <> '')::int AS ready,
      count(*) FILTER (
        WHERE c.status <> 'responded' AND m.platform = 'INSTAGRAM' AND m.last_inbound_at > ${windowStart.toISOString()}::timestamptz
      )::int AS instagram_open
    FROM message_cases c
    LEFT JOIN meta_conversations m ON m.id = c.meta_conversation_id
    WHERE c.status <> 'responded'
  `);
  const soon = await db.execute<{ id: string; case_number: number; social_username: string; last_inbound_at: unknown }>(sql`
    SELECT c.id, c.case_number, c.social_username, m.last_inbound_at
    FROM message_cases c
    JOIN meta_conversations m ON m.id = c.meta_conversation_id
    WHERE c.status <> 'responded' AND m.platform = 'INSTAGRAM' AND m.last_inbound_at > ${windowStart.toISOString()}::timestamptz
    ORDER BY m.last_inbound_at ASC, c.case_number ASC
    LIMIT ${soonLimit}
  `);
  const row = counts.rows[0];
  return {
    unanswered: toNumber(row?.unanswered),
    ready: toNumber(row?.ready),
    instagramOpen: toNumber(row?.instagram_open),
    instagramSoon: soon.rows.map((item) => ({
      id: item.id,
      caseNumber: toNumber(item.case_number),
      socialUsername: item.social_username,
      lastInboundAt: item.last_inbound_at instanceof Date ? item.last_inbound_at : new Date(String(item.last_inbound_at)),
    })),
  };
}
