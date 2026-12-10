"use server";

import {calendarAiDestination} from "@/lib/al-calendario/calendar-ai-scope";
import { z } from "zod";
import { buildCalendarAiMemory } from "@/lib/ai/calendarAiMemory";
import { chatAlCalendarEventsWithAi } from "@/lib/ai/chatAlCalendarEvents";
import {
  listAlCalendarEventsInRange,
  listRecentAlCalendarEvents,
} from "@/lib/al-calendario/calendar-data";
import {
  CALENDAR_EVENT_KINDS,
  type CalendarAiDraft,
} from "@/lib/al-calendario/calendar-kinds";
import { CALENDAR_TZ_OFFSET, instantToYmd } from "@/lib/al-calendario/dates";
import { filterNewAiDrafts } from "@/lib/al-calendario/event-similarity";
import { requireCalendarMutate } from "@/lib/al-calendario/calendar-server-auth";
import { loadAreaOptions } from "@/lib/areas/runtime";

const draftSchema = z.object({
  title: z.string().trim().min(1).max(500),
  notes: z.string().trim().max(8000).optional().default(""),
  link: z.string().trim().max(2000).nullable().optional(),
  kind: z.enum(CALENDAR_EVENT_KINDS),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable()
    .optional(),
  endTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable()
    .optional(),
});

const schema = z.object({
  selection:z.unknown(),
  contextDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(40_000),
        events: z.array(draftSchema).max(40).optional(),
      }),
    )
    .min(1)
    .max(24),
});

function existingDates(events: CalendarAiDraft[]) {
  const dates = events.map((e) => e.date).toSorted();
  const rangeStart = new Date(`${dates[0]}T00:00:00.000${CALENDAR_TZ_OFFSET}`);
  const rangeEnd = new Date(
    `${dates[dates.length - 1]}T23:59:59.999${CALENDAR_TZ_OFFSET}`,
  );
  return { rangeStart, rangeEnd };
}

export async function chatAlCalendarEventsAction(raw: unknown) {
  const r = await requireCalendarMutate();
  if (r.error || !r.session) return { error: r.error,code:"forbidden" as const };

  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: "Datos inválidos" };

  const areas=await loadAreaOptions();
  const destination=calendarAiDestination(r.session,parsed.data.selection,areas);
  if(!destination.ok)return {error:destination.error,code:"forbidden" as const};
  let memory = "";
  try {
    memory = buildCalendarAiMemory(await listRecentAlCalendarEvents(r.session,80,destination.selection,areas));
  } catch (e) {
    console.error("calendar AI memory", e);
    return {error:"No se pudo cargar el contexto de la agenda. Reintentá."};
  }

  const ai = await chatAlCalendarEventsWithAi({
    messages: parsed.data.messages.map((m) => ({
      role: m.role,
      content: m.content,
      events: m.events?.map((e) => ({
        title: e.title,
        notes: e.notes,
        link: e.link ?? null,
        kind: e.kind,
        date: e.date,
        startTime: e.startTime ?? null,
        endTime: e.endTime ?? null,
      })),
    })),
    contextDate: parsed.data.contextDate,
    memory,
  });
  if ("error" in ai) return ai;
  if (ai.events.length === 0) return ai;

  try {
    const { rangeStart, rangeEnd } = existingDates(ai.events);
    const existing = await listAlCalendarEventsInRange(
      r.session,
      rangeStart,
      new Date(rangeEnd.getTime() + 1),
      destination.selection,
      areas,
    );
    const events = filterNewAiDrafts(
      ai.events,
      existing.map((e) => {
        const { y, m, d } = instantToYmd(e.startsAt);
        const pad = (n: number) => String(n).padStart(2, "0");
        return { title: e.title, date: `${y}-${pad(m)}-${pad(d)}` };
      }),
    );
    if (events.length === 0) {
      return {
        reply: `${ai.reply}\n\nEsos eventos ya están en el calendario.`,
        events: [],
      };
    }
    return { reply: ai.reply, events };
  } catch (e) {
    console.error("chatAlCalendarEventsAction", e);
    return {error:"No se pudo comprobar los eventos existentes. Reintentá."};
  }
}
