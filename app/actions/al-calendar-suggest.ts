"use server";

import {calendarAiDestination} from "@/lib/al-calendario/calendar-ai-scope";
import { z } from "zod";
import { suggestAlCalendarEventWithAi } from "@/lib/ai/suggestAlCalendarEvent";
import {
  CALENDAR_EVENT_KINDS,
  kindUsesAi,
} from "@/lib/al-calendario/calendar-kinds";
import { requireCalendarMutate } from "@/lib/al-calendario/calendar-server-auth";
import { loadAreaOptions } from "@/lib/areas/runtime";

const schema = z.object({
  selection:z.unknown(),
  kind: z.enum(CALENDAR_EVENT_KINDS),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  query: z.string().max(200).optional().default(""),
});

export async function suggestAlCalendarEventAction(raw: unknown) {
  const r = await requireCalendarMutate();
  if (r.error || !r.session) return { error: r.error,code:"forbidden" as const };

  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: "Datos inválidos" };
  const destination=calendarAiDestination(r.session,parsed.data.selection,await loadAreaOptions());
  if(!destination.ok)return {error:destination.error,code:"forbidden" as const};
  if (!kindUsesAi(parsed.data.kind)) return { suggestions: [] };

  return suggestAlCalendarEventWithAi({
    kind: parsed.data.kind,
    date: parsed.data.date,
    query: parsed.data.query,
  });
}
