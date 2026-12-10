import {calendarReadWhere,calendarScopeGuard} from './calendar-scope-query';
import type {CalendarActor,CalendarSelection} from './calendar-access';
import type {AreaOption} from '@/lib/areas/catalog';
import {sql} from 'drizzle-orm';
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
} from "drizzle-orm";
import { getDb } from "@/db";
import { alCalendarEvents, users } from "@/db/schema";
import {
  CALENDAR_EVENT_KINDS,
  KIND_LABEL,
  type CalendarEventKind,
} from "@/lib/al-calendario/calendar-kinds";

const eventSelect = {
  areaSlug: alCalendarEvents.areaSlug,
  id: alCalendarEvents.id,
  title: alCalendarEvents.title,
  description: alCalendarEvents.description,
  link: alCalendarEvents.link,
  startsAt: alCalendarEvents.startsAt,
  endsAt: alCalendarEvents.endsAt,
  allDay: alCalendarEvents.allDay,
  kind: alCalendarEvents.kind,
  source: alCalendarEvents.source,
  createdByName: users.displayName,
  createdByEmail: users.email,
};

function foldText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export type AlCalendarEventDTO = {
  areaSlug:string|null;
  areaName:string;
  canEdit:boolean;
  id: string;
  title: string;
  description: string | null;
  link: string | null;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  kind: CalendarEventKind;
  source: "MANUAL" | "AI_ACCEPTED";
  createdByName: string | null;
};

function displayCreator(
  name: string | null,
  email: string | null,
): string | null {
  const n = name?.trim();
  if (n) return n;
  const local = email?.split("@")[0]?.trim();
  return local || null;
}

/** Eventos que intersectan el rango [rangeStart, rangeEnd) (instantes UTC). */
function areaName(areas: readonly AreaOption[], slug: string | null) {
  return areas.find((area) => area.slug === slug)?.name ?? "Agenda general";
}

export async function listAlCalendarEventsInRange(
  actor:CalendarActor,
  rangeStart: Date,
  rangeEnd: Date,
  selection:CalendarSelection={kind:"all"},
  areas: readonly AreaOption[] = [],
): Promise<AlCalendarEventDTO[]> {
  const db = getDb();
  const rows = await db
    .select({...eventSelect,canEdit:calendarScopeGuard(actor,sql`${alCalendarEvents.areaSlug}`,"write",areas.map((area)=>area.slug))})
    .from(alCalendarEvents)
    .leftJoin(users, eq(alCalendarEvents.createdByUserId, users.id))
    .where(
      and(
        calendarReadWhere(actor,selection,areas.map((area)=>area.slug)),
        lt(alCalendarEvents.startsAt, rangeEnd),
        or(
          and(
            isNull(alCalendarEvents.endsAt),
            gte(alCalendarEvents.startsAt, rangeStart),
          ),
          and(
            isNotNull(alCalendarEvents.endsAt),
            gte(alCalendarEvents.endsAt, rangeStart),
          ),
        ),
      ),
    )
    .orderBy(asc(alCalendarEvents.startsAt));

  return rows.map((row) => ({
    areaSlug:row.areaSlug,
    areaName:areaName(areas,row.areaSlug),
    canEdit:row.canEdit === true,
    id: row.id,
    title: row.title,
    description: row.description,
    link: row.link,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt?.toISOString() ?? null,
    allDay: row.allDay,
    kind: row.kind,
    source: row.source,
    createdByName: displayCreator(row.createdByName, row.createdByEmail),
  }));
}

export async function searchAlCalendarEvents(
  actor:CalendarActor,
  query: string,
  selection:CalendarSelection={kind:"all"},
  areas: readonly AreaOption[] = [],
): Promise<AlCalendarEventDTO[]> {
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return [];

  const pattern = `%${escapeLike(q)}%`;
  const folded = foldText(q);
  const kinds = CALENDAR_EVENT_KINDS.filter(
    (k) =>
      foldText(KIND_LABEL[k]).includes(folded) ||
      foldText(k).includes(folded),
  );

  const db = getDb();
  const rows = await db
    .select({...eventSelect,canEdit:calendarScopeGuard(actor,sql`${alCalendarEvents.areaSlug}`,"write",areas.map((area)=>area.slug))})
    .from(alCalendarEvents)
    .leftJoin(users, eq(alCalendarEvents.createdByUserId, users.id))
    .where(
      and(calendarReadWhere(actor,selection,areas.map((area)=>area.slug)),or(
        ilike(alCalendarEvents.title, pattern),
        ilike(alCalendarEvents.description, pattern),
        ilike(alCalendarEvents.link, pattern),
        ...(kinds.length > 0
          ? [inArray(alCalendarEvents.kind, kinds)]
          : []),
      )),
    )
    .orderBy(asc(alCalendarEvents.startsAt))
    .limit(20);

  return rows.map((row) => ({
    areaSlug:row.areaSlug,
    areaName:areaName(areas,row.areaSlug),
    canEdit:row.canEdit === true,
    id: row.id,
    title: row.title,
    description: row.description,
    link: row.link,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt?.toISOString() ?? null,
    allDay: row.allDay,
    kind: row.kind,
    source: row.source,
    createdByName: displayCreator(row.createdByName, row.createdByEmail),
  }));
}

export type AlCalendarEventMemoryRow = Pick<
  AlCalendarEventDTO,
  "title" | "description" | "link" | "startsAt" | "endsAt" | "allDay" | "kind"
>;

/** Últimos eventos creados, para memoria de la IA. */
export async function listRecentAlCalendarEvents(
  actor:CalendarActor,
  limit = 80,
  selection:CalendarSelection={kind:"all"},
  areas: readonly AreaOption[] = [],
): Promise<AlCalendarEventMemoryRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      title: alCalendarEvents.title,
      description: alCalendarEvents.description,
      link: alCalendarEvents.link,
      startsAt: alCalendarEvents.startsAt,
      endsAt: alCalendarEvents.endsAt,
      allDay: alCalendarEvents.allDay,
      kind: alCalendarEvents.kind,
    })
    .from(alCalendarEvents)
    .where(calendarReadWhere(actor,selection,areas.map((area)=>area.slug)))
    .orderBy(desc(alCalendarEvents.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    title: row.title,
    description: row.description,
    link: row.link,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt?.toISOString() ?? null,
    allDay: row.allDay,
    kind: row.kind,
  }));
}
