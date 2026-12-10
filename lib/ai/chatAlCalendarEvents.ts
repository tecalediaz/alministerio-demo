import { z } from "zod";
import { deepseekChatJson, type DeepseekMessage } from "@/lib/ai/deepseek";
import { demoCalendarChat } from "@/lib/demo/ai";
import {
  coerceDraft,
  eventsFromPayload,
  formatDateEs,
} from "@/lib/ai/parseAlCalendarEvents";
import { isAllDayKind, type CalendarAiDraft } from "@/lib/al-calendario/calendar-kinds";

export type CalendarAiChatMessage = {
  role: "user" | "assistant";
  content: string;
  events?: CalendarAiDraft[];
};

const MAX_USER_TEXT = 40_000;
const MAX_REPLY = 2_000;
const MAX_HISTORY = 20;

const responseSchema = z.object({
  reply: z.string().trim().min(1).max(MAX_REPLY),
  events: z.array(z.unknown()).max(40).optional().default([]),
});

function completeDrafts(raw: unknown[]): CalendarAiDraft[] {
  return raw.flatMap((item) => {
    const draft = coerceDraft(item, { defaultActivityTimes: false });
    if (!draft) return [];
    if (!isAllDayKind(draft.kind) && !draft.startTime) return [];
    return [draft];
  });
}

function systemPrompt(contextDate: string, memory: string): string {
  const memoryBlock = memory.trim() ? `\n\n${memory.trim()}\n` : "";
  return `Sos el asistente del calendario institucional (ministerio, Argentina). Conversás para armar eventos: pedís lo que falte y no inventás datos.
${memoryBlock}
Respondé SOLO JSON válido:
{"reply":"...","events":[{"title":"...","notes":"...","link":"https://..."|null,"kind":"EFEMERIDE|ACTIVIDAD|GENERAL","date":"YYYY-MM-DD","startTime":"HH:mm"|null,"endTime":"HH:mm"|null}]}

Reglas:
- reply: breve, español rioplatense, sin markdown. Una pregunta a la vez si falta algo.
- Si la memoria tiene un patrón claro para un título parecido, usá ese tipo, horario, notas y link. En reply mencionálo en una frase ("como las otras, a las 10:00"). No preguntes lo que ya se puede inferir.
- Pedí solo lo que no se pueda inferir: título, fecha, o horario si es una actividad nueva sin precedente. La hora de fin es opcional: no la pidas si no la mencionaron, salvo que la memoria tenga una habitual.
- link: URL http/https si el usuario la dio o hay un enlace en el texto; si no, null. No inventes links ni preguntes por un link si no lo mencionaron.
- kind: EFEMERIDE (día histórico/institucional), ACTIVIDAD (reunión, acto, visita, plazo CON hora de inicio), GENERAL (otra cosa, sin horario). No uses CUMPLEANOS ni HBD: un cumpleaños es GENERAL. Si hay precedente, usá ese kind.
- startTime en HH:mm solo si kind es ACTIVIDAD; si no, null. endTime solo si el usuario la dio o hay un horario de fin habitual en memoria; si no, null.
- No inventes fecha. Si es ambigua, usá la fecha de referencia: ${formatDateEs(contextDate)} (${contextDate}).
- Horario de una actividad: usá la memoria si hay precedente; si no hay, preguntá y dejá events: [].
- No copies la memoria como listado a cargar: es contexto, no eventos nuevos.
- Podés recibir un listado largo o desordenado: extraé lo usable y preguntá solo lo que falte.
- events: solo eventos completos y listos para guardar. Máximo 40. Si todavía falta algo, events: [].
- Si el usuario confirma o pide un cambio, actualizá events.`;
}

function historyToMessages(
  history: CalendarAiChatMessage[],
): DeepseekMessage[] {
  return history.slice(-MAX_HISTORY).map((m) => {
    if (m.role === "user") {
      return { role: "user" as const, content: m.content.slice(0, MAX_USER_TEXT) };
    }
    if (m.events && m.events.length > 0) {
      return {
        role: "assistant" as const,
        content: `${m.content}\n\nEventos propuestos:\n${JSON.stringify(m.events)}`,
      };
    }
    return { role: "assistant" as const, content: m.content };
  });
}

function replyFromPayload(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const rec = payload as Record<string, unknown>;
  return String(rec.reply ?? rec.mensaje ?? rec.message ?? "").trim();
}

export async function chatAlCalendarEventsWithAi(input: {
  messages: CalendarAiChatMessage[];
  contextDate: string;
  memory?: string;
}): Promise<{ reply: string; events: CalendarAiDraft[] } | { error: string }> {
  const history = input.messages.filter((m) => m.content.trim());
  if (history.length === 0) {
    return { error: "Escribí un mensaje." };
  }

  const result = await deepseekChatJson({
    temperature: 0.3,
    maxTokens: 4000,
    demoReply: () => demoCalendarChat(history.findLast((m) => m.role === "user")?.content ?? "", input.contextDate),
    messages: [
      {
        role: "system",
        content: systemPrompt(input.contextDate, input.memory ?? ""),
      },
      ...historyToMessages(history),
    ],
  });

  if ("error" in result) {
    return {
      error:
        result.error === "Falta DEEPSEEK_API_KEY"
          ? "Falta DEEPSEEK_API_KEY para conversar con IA."
          : "No se pudo responder. Intentá de nuevo.",
    };
  }

  try {
    const payload: unknown = JSON.parse(result.content);
    const strict = responseSchema.safeParse(payload);
    if (strict.success) {
      return {
        reply: strict.data.reply.slice(0, MAX_REPLY),
        events: completeDrafts(strict.data.events),
      };
    }
    const reply = replyFromPayload(payload).slice(0, MAX_REPLY);
    const events = completeDrafts(eventsFromPayload(payload));
    if (!reply && events.length === 0) {
      console.error(
        "chatAlCalendarEventsWithAi invalid",
        result.content.slice(0, 400),
      );
      return { error: "Respuesta de IA inválida" };
    }
    return {
      reply:
        reply ||
        (events.length > 0
          ? "Así quedaría. ¿Lo agregamos?"
          : "No pude armar la respuesta. Probá de nuevo."),
      events,
    };
  } catch (e) {
    console.error("chatAlCalendarEventsWithAi", e);
    return { error: "Respuesta de IA inválida" };
  }
}
