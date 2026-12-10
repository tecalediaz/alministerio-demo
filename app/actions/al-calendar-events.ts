"use server";

import type {CalendarActionFailure} from "@/lib/al-calendario/calendar-failure";
import {validateCalendarBatchTargets} from "@/lib/al-calendario/calendar-ai-scope";
import {randomUUID} from 'node:crypto';
import {resolveCalendarSelection,canEditCalendarScope,type CalendarSelection} from '@/lib/al-calendario/calendar-access';
import {buildCalendarMutationQuery,buildCalendarBatchQuery} from '@/lib/al-calendario/calendar-store';
import {executeCalendarQuery} from '@/lib/al-calendario/calendar-transport';
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  allDayEndInstant,
  allDayStartInstant,
  monthRangeUtc,
  zonedDateTimeToInstant,
} from "@/lib/al-calendario/dates";
import {
  listAlCalendarEventsInRange,
  searchAlCalendarEvents,
  type AlCalendarEventDTO,
} from "@/lib/al-calendario/calendar-data";
import {
  CALENDAR_EVENT_KINDS,
  isAllDayKind,
  type CalendarEventKind,
} from "@/lib/al-calendario/calendar-kinds";
import {
  requireCalendarMutate,
  requireCalendarView,
} from "@/lib/al-calendario/calendar-server-auth";
import { calendarLinkFromInput } from "@/lib/al-calendario/event-link";
import { loadAreaOptions } from "@/lib/areas/runtime";

const uuidZ = z.string().uuid();

export async function listAlCalendarEventsAction(
  year: number,
  month: number,
  selection:CalendarSelection={kind:"all"},
): Promise<CalendarActionFailure | { ok: true; events: AlCalendarEventDTO[] }> {
  const r = await requireCalendarView();
  if (r.error || !r.session) return { error: r.error,code:"forbidden" };
  const areas=await loadAreaOptions();
  const scope=resolveCalendarSelection(r.session,selection,areas);
  if(!scope.ok)return {error:scope.error,code:"forbidden"};

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return { error: "Mes inválido",code:"invalid" };
  }

  try {
    const { rangeStart, rangeEnd } = monthRangeUtc(year, month);
    const events = await listAlCalendarEventsInRange(r.session,rangeStart, rangeEnd,scope.selection,areas);
    return { ok: true, events };
  } catch (e) {
    console.error("listAlCalendarEventsAction", e);
    return { error: "No se pudo cargar el calendario" };
  }
}

export async function listAlCalendarEventsForYearAction(
  year: number,
  selection:CalendarSelection={kind:"all"},
): Promise<CalendarActionFailure | { ok: true; events: AlCalendarEventDTO[] }> {
  const r = await requireCalendarView();
  if (r.error || !r.session) return { error: r.error,code:"forbidden" };
  const areas=await loadAreaOptions();
  const scope=resolveCalendarSelection(r.session,selection,areas);
  if(!scope.ok)return {error:scope.error,code:"forbidden"};

  if (!Number.isInteger(year)) return { error: "Año inválido",code:"invalid" };

  try {
    const { rangeStart } = monthRangeUtc(year, 1);
    const { rangeStart: rangeEnd } = monthRangeUtc(year + 1, 1);
    const events = await listAlCalendarEventsInRange(r.session,rangeStart, rangeEnd,scope.selection,areas);
    return { ok: true, events };
  } catch (e) {
    console.error("listAlCalendarEventsForYearAction", e);
    return { error: "No se pudo cargar el calendario" };
  }
}

export async function searchAlCalendarEventsAction(
  query: string,
  selection:CalendarSelection={kind:"all"},
): Promise<CalendarActionFailure | { ok: true; events: AlCalendarEventDTO[] }> {
  const r = await requireCalendarView();
  if (r.error || !r.session) return { error: r.error,code:"forbidden" };
  const areas=await loadAreaOptions();
  const scope=resolveCalendarSelection(r.session,selection,areas);
  if(!scope.ok)return {error:scope.error,code:"forbidden"};

  const q = typeof query === "string" ? query.trim() : "";
  if (q.length < 2) return { ok: true, events: [] };
  if (q.length > 80) return { error: "Búsqueda demasiado larga",code:"invalid" };

  try {
    const events = await searchAlCalendarEvents(r.session,q,scope.selection,areas);
    return { ok: true, events };
  } catch (e) {
    console.error("searchAlCalendarEventsAction", e);
    return { error: "No se pudo buscar" };
  }
}

const createManualSchema = z.object({
  areaSlug:z.string().nullable(),
  title: z.string().trim().min(1).max(500),
  description: z.string().max(8000).optional().nullable(),
  link: z.string().trim().max(2000).optional().nullable(),
  kind: z.enum(CALENDAR_EVENT_KINDS),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional()
    .nullable(),
  endTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional()
    .nullable(),
});

function instantFromManual(
  data: z.infer<typeof createManualSchema>,
  allDay: boolean,
): {
  startsAt: Date;
  endsAt: Date | null;
} {
  if (allDay) {
    return {
      startsAt: allDayStartInstant(data.startDate),
      endsAt: allDayEndInstant(data.startDate),
    };
  }
  if (!data.startTime) {
    throw new Error("start-required");
  }
  return {
    startsAt: zonedDateTimeToInstant(`${data.startDate}T${data.startTime}`),
    endsAt: data.endTime
      ? zonedDateTimeToInstant(`${data.startDate}T${data.endTime}`)
      : null,
  };
}

export async function createAlCalendarEventAction(
  raw: unknown,
): Promise<CalendarActionFailure | { ok: true; id: string }> {
  const r = await requireCalendarMutate();
  if (r.error || !r.session) return { error: r.error,code:"forbidden" };

  const parsed = createManualSchema.safeParse(raw);
  if (!parsed.success) return { error: "Datos inválidos",code:"invalid" };

  const linkParsed = calendarLinkFromInput(parsed.data.link);
  if (linkParsed.error) return { error: linkParsed.error };

  const kind = parsed.data.kind as CalendarEventKind;
  const allDay = isAllDayKind(kind);
  let startsAt: Date;
  let endsAt: Date | null;
  try {
    const x = instantFromManual(parsed.data, allDay);
    startsAt = x.startsAt;
    endsAt = x.endsAt;
    if (endsAt && endsAt.getTime() < startsAt.getTime()) {
      return { error: "La hora de fin debe ser posterior al inicio" };
    }
  } catch (e) {
    if (e instanceof Error && e.message === "start-required") {
      return { error: "La hora de inicio es obligatoria" };
    }
    return { error: "Fechas inválidas" };
  }
  const areas=await loadAreaOptions();
  if(!canEditCalendarScope(r.session,parsed.data.areaSlug,areas))return {error:"No tenés permiso para esa agenda.",code:"forbidden"};
  const id=randomUUID();
  let row;
  try{[row]=await executeCalendarQuery(buildCalendarMutationQuery(r.session,{op:'create',id,data:{...parsed.data,description:parsed.data.description?.trim()||null,link:linkParsed.link,startsAt,endsAt,allDay,kind,source:'MANUAL'}},areas.map((area)=>area.slug)));}
  catch(e){console.error('calendar create',e);return {error:'No se pudo guardar el evento. Tus datos siguen en el formulario.'};}
  if(!row)return {error:'El evento no está disponible o tu permiso cambió.',code:'forbidden'};
  revalidatePath("/al-calendario");
  return { ok: true, id: row.id };
}

const bulkCreateSchema = z.array(createManualSchema).min(1).max(40);

export async function createAlCalendarEventsFromAiAction(
  raw: unknown,
): Promise<CalendarActionFailure | { ok: true; count: number }> {
  const r = await requireCalendarMutate();
  if (r.error || !r.session) return { error: r.error,code:"forbidden" };

  const parsed = bulkCreateSchema.safeParse(raw);
  if (!parsed.success) return { error: "Datos inválidos",code:"invalid" };

  const areas=await loadAreaOptions();
  const targets=validateCalendarBatchTargets(r.session,parsed.data,areas);
  if(!targets.ok)return {error:targets.error};
  const now = new Date();
  const rows: {
    areaSlug:string|null;
    title: string;
    description: string | null;
    link: string | null;
    startsAt: Date;
    endsAt: Date | null;
    allDay: boolean;
    kind: CalendarEventKind;
    source: "AI_ACCEPTED";
    createdByUserId: string;
    updatedAt: Date;
  }[] = [];

  for (const item of parsed.data) {
    const kind = item.kind as CalendarEventKind;
    const allDay = isAllDayKind(kind);
    try {
      const x = instantFromManual(item, allDay);
      if (x.endsAt && x.endsAt.getTime() < x.startsAt.getTime()) {
        return { error: "La hora de fin debe ser posterior al inicio" };
      }
      const desc = item.description?.trim();
      const linkParsed = calendarLinkFromInput(item.link);
      if (linkParsed.error) return { error: linkParsed.error };
      if(!canEditCalendarScope(r.session,item.areaSlug,areas))return {error:"No tenés permiso para una de las agendas.",code:"forbidden"};
      rows.push({
        areaSlug:item.areaSlug,
        title: item.title.trim(),
        description: desc ? desc : null,
        link: linkParsed.link,
        startsAt: x.startsAt,
        endsAt: x.endsAt,
        allDay,
        kind,
        source: "AI_ACCEPTED",
        createdByUserId: r.session.sub,
        updatedAt: now,
      });
    } catch (e) {
      if (e instanceof Error && e.message === "start-required") {
        return { error: "La hora de inicio es obligatoria" };
      }
      return { error: "Fechas inválidas" };
    }
  }

  try {
    const saved=await executeCalendarQuery(buildCalendarBatchQuery(r.session,rows.map(data=>({id:randomUUID(),data})),areas.map((area)=>area.slug)));
    if(saved.length!==rows.length)return {error:"No se guardó el lote: tu permiso cambió.",code:"forbidden"};
  } catch (e) {
    console.error("createAlCalendarEventsFromAiAction", e);
    return { error: "No se pudieron guardar los eventos" };
  }
  revalidatePath("/al-calendario");
  return { ok: true, count: rows.length };
}

const updateSchema = createManualSchema.extend({
  id: uuidZ,
});

export async function updateAlCalendarEventAction(
  raw: unknown,
): Promise<CalendarActionFailure | { ok: true }> {
  const r = await requireCalendarMutate();
  if (r.error || !r.session) return { error: r.error,code:"forbidden" };

  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) return { error: "Datos inválidos",code:"invalid" };

  const linkParsed = calendarLinkFromInput(parsed.data.link);
  if (linkParsed.error) return { error: linkParsed.error };

  const kind = parsed.data.kind as CalendarEventKind;
  const allDay = isAllDayKind(kind);
  let startsAt: Date;
  let endsAt: Date | null;
  try {
    const x = instantFromManual(parsed.data, allDay);
    startsAt = x.startsAt;
    endsAt = x.endsAt;
    if (endsAt && endsAt.getTime() < startsAt.getTime()) {
      return { error: "La hora de fin debe ser posterior al inicio" };
    }
  } catch (e) {
    if (e instanceof Error && e.message === "start-required") {
      return { error: "La hora de inicio es obligatoria" };
    }
    return { error: "Fechas inválidas" };
  }

  const areas=await loadAreaOptions();
  if(!canEditCalendarScope(r.session,parsed.data.areaSlug,areas))return {error:"No tenés permiso para esa agenda.",code:"forbidden"};
  let updated;
  try{[updated]=await executeCalendarQuery(buildCalendarMutationQuery(r.session,{op:'update',id:parsed.data.id,data:{...parsed.data,description:parsed.data.description?.trim()||null,link:linkParsed.link,startsAt,endsAt,allDay,kind,source:'MANUAL'}},areas.map((area)=>area.slug)));}
  catch(e){console.error('calendar update',e);return {error:'No se pudo guardar. Tus datos siguen en el formulario.'};}
  if(!updated)return {error:'El evento no está disponible o tu permiso cambió.',code:'forbidden'};
  revalidatePath("/al-calendario");
  return { ok: true };
}

export async function deleteAlCalendarEventAction(
  id: string,
): Promise<CalendarActionFailure | { ok: true }> {
  const r = await requireCalendarMutate();
  if (r.error || !r.session) return { error: r.error,code:"forbidden" };

  const idParse = uuidZ.safeParse(id);
  if (!idParse.success) return { error: "ID inválido",code:"invalid" };

  let del;
  const areas=await loadAreaOptions();
  try{[del]=await executeCalendarQuery(buildCalendarMutationQuery(r.session,{op:'delete',id:idParse.data},areas.map((area)=>area.slug)));}
  catch(e){console.error('calendar delete',e);return {error:'No se pudo eliminar el evento.'};}
  if(!del)return {error:'El evento no está disponible o tu permiso cambió.',code:'forbidden'};
  revalidatePath("/al-calendario");
  return { ok: true };
}
