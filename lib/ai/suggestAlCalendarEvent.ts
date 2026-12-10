import { z } from "zod";
import { deepseekChatJson } from "@/lib/ai/deepseek";
import { demoCalendarSuggestion } from "@/lib/demo/ai";
import {
  KIND_LABEL,
  kindUsesAi,
  type CalendarAiSuggestion,
  type CalendarEventKind,
} from "@/lib/al-calendario/calendar-kinds";

const suggestionSchema = z.object({
  title: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(800).optional().default(""),
});

function formatDateEs(ymd: string): string {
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

function foldText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

/** Si el modelo no respetó el prefijo, arma un título que sí se pueda autocompletar. */
export function titleFromPrefix(query: string, title: string): string {
  const q = query.trim();
  if (!q) return title;
  const fq = foldText(q);
  const ft = foldText(title);
  if (ft.startsWith(fq)) return title;
  let n = 0;
  while (n < fq.length && n < ft.length && fq[n] === ft[n]) n += 1;
  if (n >= Math.min(3, fq.length)) {
    let consumed = 0;
    let i = 0;
    while (i < title.length && consumed < n) {
      const piece = foldText(title[i] ?? "");
      if (piece) consumed += piece.length;
      i += 1;
    }
    return `${q}${title.slice(i)}`;
  }
  const glue = q.endsWith(" ") ? "" : " ";
  return `${q}${glue}${title}`;
}

function systemPrompt(kind: CalendarEventKind): string {
  const extra =
    kind === "EFEMERIDE"
      ? "Completá una efeméride real de Argentina o institucional. No inventes decretos."
      : "Completá una actividad institucional (reunión, acto, visita, plazo).";

  return `Completás el título de un evento de calendario (ministerio, Argentina).
Respondé SOLO JSON válido: {"title":"...","notes":"..."}
${extra}
Si hay un prefijo escrito, el title DEBE continuar ese prefijo. Podés corregir tildes y mayúsculas.
Ejemplo: prefijo "dia de la in" → title "Día de la Infancia".
Notas: 1 oración, sin inventar datos. Español rioplatense.`;
}

export async function suggestAlCalendarEventWithAi(input: {
  kind: CalendarEventKind;
  date: string;
  query: string;
}): Promise<{ suggestions: CalendarAiSuggestion[] } | { error: string }> {
  if (!kindUsesAi(input.kind)) {
    return { suggestions: [] };
  }
  const query = input.query.trim();
  if (query.length < 2) {
    return { suggestions: [] };
  }

  const result = await deepseekChatJson({
    temperature: 0.3,
    maxTokens: 250,
    demoReply: () => demoCalendarSuggestion(query),
    messages: [
      { role: "system", content: systemPrompt(input.kind) },
      {
        role: "user",
        content: [
          `Tipo: ${KIND_LABEL[input.kind]}`,
          `Fecha: ${formatDateEs(input.date)} (${input.date})`,
          `Prefijo a completar: ${query}`,
        ].join("\n"),
      },
    ],
  });

  if ("error" in result) {
    return {
      error:
        result.error === "Falta DEEPSEEK_API_KEY"
          ? "Falta DEEPSEEK_API_KEY para sugerir con IA."
          : "No se pudieron generar sugerencias.",
    };
  }

  try {
    const parsed = suggestionSchema.safeParse(JSON.parse(result.content));
    if (!parsed.success) return { error: "Respuesta de IA inválida" };
    const title = titleFromPrefix(query, parsed.data.title);
    return {
      suggestions: [{ title, notes: parsed.data.notes ?? "" }],
    };
  } catch {
    return { error: "Respuesta de IA inválida" };
  }
}
