import { z } from "zod";
import { deepseekChatJson } from "@/lib/ai/deepseek";
import { demoCalendarParse } from "@/lib/demo/ai";
import {
  CALENDAR_EVENT_KINDS,
  isAllDayKind,
  type CalendarAiDraft,
  type CalendarEventKind,
} from "@/lib/al-calendario/calendar-kinds";
import { parseCalendarLink } from "@/lib/al-calendario/event-link";

const MAX_USER_TEXT = 40_000;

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

const responseSchema = z.object({
  events: z.array(draftSchema).max(40),
});

export function formatDateEs(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function foldKind(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

function coerceKind(raw: unknown): CalendarEventKind | null {
  const s = foldKind(String(raw ?? ""));
  if (!s) return null;
  if (s === "EFEMERIDE" || s.includes("EFEMER")) return "EFEMERIDE";
  if (s === "ACTIVIDAD" || s === "ACTIVITY") return "ACTIVIDAD";
  if (
    s === "CUMPLEANOS" ||
    s === "HBD" ||
    s === "BIRTHDAY" ||
    s.includes("CUMPLE")
  ) {
    return "GENERAL";
  }
  if (s === "GENERAL") return "GENERAL";
  return null;
}

function coerceTime(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  const s = String(raw).trim();
  const m = s.match(/^(\d{1,2})[:hH](\d{2})(?::\d{2})?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function coerceDate(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (!dmy) return null;
  const d = Number(dmy[1]);
  const m = Number(dmy[2]);
  let y = Number(dmy[3]);
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function eventsFromPayload(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const rec = payload as Record<string, unknown>;
  if (Array.isArray(rec.events)) return rec.events;
  if (Array.isArray(rec.eventos)) return rec.eventos;
  return [];
}

export function coerceDraft(
  raw: unknown,
  options?: { defaultActivityTimes?: boolean },
): CalendarAiDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  const title = String(rec.title ?? rec.titulo ?? "").trim();
  if (!title) return null;
  const kind = coerceKind(rec.kind ?? rec.tipo);
  const date = coerceDate(rec.date ?? rec.fecha);
  if (!kind || !date) return null;
  const notes = String(rec.notes ?? rec.notas ?? "").trim();
  const parsed = draftSchema.safeParse({
    title: title.slice(0, 500),
    notes: notes.slice(0, 8000),
    link: rec.link ?? rec.url ?? rec.enlace ?? null,
    kind,
    date,
    startTime: coerceTime(rec.startTime ?? rec.horaInicio ?? rec.start),
    endTime: coerceTime(rec.endTime ?? rec.horaFin ?? rec.end),
  });
  if (!parsed.success) return null;
  const allDay = isAllDayKind(parsed.data.kind);
  const defaultTimes = options?.defaultActivityTimes ?? true;
  const startTime = parsed.data.startTime ?? (defaultTimes ? "09:00" : null);
  const endTime = parsed.data.endTime ?? null;
  return {
    title: parsed.data.title.trim(),
    notes: parsed.data.notes?.trim() ?? "",
    link: parseCalendarLink(parsed.data.link),
    kind: parsed.data.kind,
    date: parsed.data.date,
    startTime: allDay ? null : startTime,
    endTime: allDay ? null : endTime,
  };
}

function systemPrompt(contextDate: string): string {
  return `Ordenás texto desordenado (notas, chats, listados, copypaste) y lo convertís en eventos de calendario institucional (ministerio, Argentina).

Respondé SOLO JSON válido:
{"events":[{"title":"...","notes":"...","link":"https://..."|null,"kind":"EFEMERIDE|ACTIVIDAD|GENERAL","date":"YYYY-MM-DD","startTime":"HH:mm"|null,"endTime":"HH:mm"|null}]}

Reglas:
- El texto suele ser largo, repetido o confuso: extraé solo hechos con fecha (explícita o claramente deducible).
- Un evento = un día. Si hay un rango ("del 3 al 5"), un evento por día o el primer día con el rango en notes.
- kind: EFEMERIDE (día histórico/institucional), ACTIVIDAD (reunión, acto, visita, plazo con horario), GENERAL (cualquier otra cosa, sin horario). No uses CUMPLEANOS ni HBD: un cumpleaños es GENERAL.
- startTime en HH:mm (dos dígitos) obligatorio si kind es ACTIVIDAD; si no, null. endTime es opcional (null si no hay).
- date siempre YYYY-MM-DD.
- Títulos cortos en español. notes: 1 o 2 oraciones, sin inventar.
- link: URL http/https si el texto trae un enlace; si no, null. No inventes links.
- Si una fecha es ambigua (solo día o día/mes), usá el año/mes de referencia: ${formatDateEs(contextDate)} (${contextDate}).
- No inventes eventos. Si no hay nada usable, events: [].
- Máximo 40 eventos; priorizá los más claros.`;
}

export async function parseAlCalendarEventsWithAi(input: {
  text: string;
  contextDate: string;
}): Promise<{ events: CalendarAiDraft[] } | { error: string }> {
  const text = input.text.trim().slice(0, MAX_USER_TEXT);
  if (!text) {
    return { error: "Pegá el texto para ordenarlo." };
  }

  const result = await deepseekChatJson({
    temperature: 0.2,
    maxTokens: 5000,
    demoReply: () => demoCalendarParse(text, input.contextDate),
    messages: [
      { role: "system", content: systemPrompt(input.contextDate) },
      { role: "user", content: text },
    ],
  });

  if ("error" in result) {
    return {
      error:
        result.error === "Falta DEEPSEEK_API_KEY"
          ? "Falta DEEPSEEK_API_KEY para ordenar con IA."
          : "No se pudo ordenar el texto.",
    };
  }

  try {
    const payload: unknown = JSON.parse(result.content);
    const strict = responseSchema.safeParse(payload);
    if (strict.success) {
      return { events: strict.data.events.flatMap((e) => coerceDraft(e) ?? []) };
    }
    const events = eventsFromPayload(payload).flatMap((e) => coerceDraft(e) ?? []);
    if (events.length === 0) {
      console.error(
        "parseAlCalendarEventsWithAi invalid",
        result.content.slice(0, 400),
      );
      return { error: "Respuesta de IA inválida" };
    }
    return { events };
  } catch (e) {
    console.error("parseAlCalendarEventsWithAi", e);
    return { error: "Respuesta de IA inválida" };
  }
}
