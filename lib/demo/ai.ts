/**
 * IA simulada del modo demo. No llama a ningún servicio: arma respuestas con reglas simples
 * a partir de lo que escribió la persona, con la misma forma que devuelve la IA real.
 */
const TIME = /\b([01]?\d|2[0-3])[:.h]([0-5]\d)\b|\ba las ([01]?\d|2[0-3])\b/i;

function tidy(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return clean;
  const capital = clean.charAt(0).toUpperCase() + clean.slice(1);
  return /[.!?…]$/.test(capital) ? capital : `${capital}.`;
}

function timeFrom(text: string): string | null {
  const match = text.match(TIME);
  if (!match) return null;
  const hour = match[1] ?? match[3];
  return `${hour.padStart(2, "0")}:${match[2] ?? "00"}`;
}

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DAY = new RegExp(`\\b(?:el\\s+)?(?:(${WEEKDAYS.join("|")}|miercoles|sabado)\\s*)?(\\d{1,2})\\b(?!\\s*(?:hs|h|:))`, "i");
const RELATIVE = /\b(hoy|mañana|pasado mañana)\b/i;

/** Fecha del texto ("el viernes 18", "mañana"); si no dice, la del día elegido. Formato AAAA-MM-DD. */
function dateFrom(text: string, contextDate: string): string {
  const base = new Date(`${contextDate}T12:00:00Z`);
  const relative = text.match(RELATIVE)?.[1]?.toLowerCase();
  if (relative) {
    base.setUTCDate(base.getUTCDate() + (relative === "hoy" ? 0 : relative === "mañana" ? 1 : 2));
    return base.toISOString().slice(0, 10);
  }
  const withoutTime = text.replace(TIME, " ");
  const day = Number(withoutTime.match(DAY)?.[2]);
  if (day >= 1 && day <= 31) {
    const candidate = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), day, 12));
    // Un día que ya pasó en el mes es del mes siguiente.
    if (candidate < new Date(base.getTime() - 86_400_000)) candidate.setUTCMonth(candidate.getUTCMonth() + 1);
    return candidate.toISOString().slice(0, 10);
  }
  return contextDate;
}

/** Título sin la fecha ni el horario, que ya van en sus campos. */
function titleFrom(line: string): string {
  const stripped = line
    .replace(TIME, " ")
    .replace(RELATIVE, " ")
    .replace(new RegExp(DAY.source, "i"), " ")
    .replace(/\s+(el|a las|desde las)\s*$/i, " ")
    .replace(/\s+/g, " ");
  return tidy(stripped).replace(/[.]$/, "").slice(0, 110);
}

function eventFrom(line: string, contextDate: string) {
  const startTime = timeFrom(line);
  return {
    title: titleFrom(line),
    notes: "Evento armado por la IA simulada de la demo.",
    link: null,
    kind: startTime ? "ACTIVIDAD" : "GENERAL",
    date: dateFrom(line, contextDate),
    startTime,
    endTime: null,
  };
}

/** Corrección de una consulta o de una respuesta: misma idea, texto prolijo. */
export function demoRewrite(text: string) {
  return { message: tidy(text) };
}

export function demoDifusionTitle(brief: string) {
  const words = tidy(brief).replace(/[.]$/, "").split(" ").slice(0, 9);
  // Un título no termina en artículo o preposición.
  while (words.length > 3 && /^(a|al|con|de|del|el|en|la|las|los|para|por|un|una|y)$/i.test(words.at(-1)!)) words.pop();
  return { title: words.join(" ") };
}

export function demoCalendarSuggestion(query: string) {
  return { title: tidy(query).replace(/[.]$/, ""), notes: "Sugerencia de la IA simulada de la demo." };
}

export function demoCalendarChat(lastUserText: string, contextDate: string) {
  const line = lastUserText.split("\n").find((item) => item.trim()) ?? "";
  if (line.trim().length < 4) {
    return { reply: "Contame qué evento querés cargar: título y, si tiene, horario. (IA simulada de la demo.)", events: [] };
  }
  return {
    reply: "Armé este evento con lo que escribiste. Revisalo y guardalo si está bien. (IA simulada de la demo.)",
    events: [eventFrom(line, contextDate)],
  };
}

export function demoCalendarParse(text: string, contextDate: string) {
  const lines = text.split("\n").map((line) => line.trim()).filter((line) => line.length >= 4).slice(0, 8);
  return { events: lines.map((line) => eventFrom(line, contextDate)) };
}

export function demoScreenshotExtraction() {
  return {
    ok: true as const,
    message: "Hola, quería saber si las inscripciones a las escuelas deportivas siguen abiertas. (Lectura simulada de la demo.)",
    username: "vecina.demo",
    platform: "INSTAGRAM",
  };
}
