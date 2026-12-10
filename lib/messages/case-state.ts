import { MESSAGE_LOAD_TIME_ZONE } from "./load-details";

/**
 * Estado que ve el equipo, derivado de columnas existentes:
 * - `sent` (Enviada): el caso quedó en `responded` (se envió por Instagram, llegó el eco de la red o alguien lo marcó).
 * - `ready` (Lista sin enviar): hay texto de respuesta pero todavía no se envió.
 * - `unanswered` (Sin respuesta): no hay texto de respuesta.
 * Las listas sin enviar siguen siendo pendientes: el vecino todavía no recibió nada.
 */
export type CaseState = "unanswered" | "ready" | "sent";

export const CASE_STATE_LABELS: Record<CaseState, string> = {
  unanswered: "Sin respuesta",
  ready: "Lista sin enviar",
  sent: "Enviada",
};

export type CaseStateInput = { status: string; replyText: string | null | undefined };

export function messageCaseState(row: CaseStateInput): CaseState {
  if (row.status === "responded") return "sent";
  return row.replyText?.trim() ? "ready" : "unanswered";
}

export function isPendingCase(row: CaseStateInput): boolean {
  return messageCaseState(row) !== "sent";
}

/**
 * "Marcar como enviada" se ofrece cuando la respuesta está lista y el panel no la envía solo:
 * casos cargados a mano y de Facebook; en Instagram, solo si ya no se puede enviar desde acá (venció la ventana).
 */
export function canMarkCaseSent(input: { state: CaseState; metaPlatform: "INSTAGRAM" | "FACEBOOK" | null; instagramWindowOpen: boolean }): boolean {
  if (input.state !== "ready") return false;
  return input.metaPlatform !== "INSTAGRAM" || !input.instagramWindowOpen;
}

/** Máximo de casos que se derivan de una vez (lo mismo que acepta `markMessagesSentAction`). */
export const MAX_DERIVE_BATCH = 200;

/**
 * Qué copia "Copiar pendientes" en un área: las consultas sin respuesta que todavía no se derivaron.
 * Las ya derivadas quedan aparte, para volver a copiarlas solo si se pide.
 */
export function areaCopySelection<T extends CaseStateInput>(rows: readonly T[]): { fresh: T[]; derived: T[] } {
  const fresh: T[] = [];
  const derived: T[] = [];
  for (const row of rows) {
    if (messageCaseState(row) !== "unanswered") continue;
    if (row.status === "sent_to_area") derived.push(row);
    else fresh.push(row);
  }
  return { fresh: fresh.slice(0, MAX_DERIVE_BATCH), derived };
}

// ── Filtros de la bandeja ──

export const BOARD_VIEWS = ["pending", "sent", "all"] as const;
export type BoardView = (typeof BOARD_VIEWS)[number];

export type BoardFilters = {
  view: BoardView;
  /** Solo los casos asignados a quien mira. */
  mine: boolean;
  /** Fechas de llegada `YYYY-MM-DD` (hora de Argentina); vacío = sin límite. */
  from: string;
  to: string;
};

export const DEFAULT_BOARD_FILTERS: BoardFilters = { view: "pending", mine: false, from: "", to: "" };

const YMD = /^\d{4}-\d{2}-\d{2}$/;

function validYmd(value: unknown): string {
  if (typeof value !== "string" || !YMD.test(value)) return "";
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : "";
}

/** Lee la última elección guardada (localStorage). Cualquier dato roto vuelve al valor por defecto. */
export function parseBoardFilters(raw: string | null | undefined): BoardFilters {
  if (!raw) return DEFAULT_BOARD_FILTERS;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return DEFAULT_BOARD_FILTERS;
    const record = value as Record<string, unknown>;
    const view = (BOARD_VIEWS as readonly unknown[]).includes(record.view) ? (record.view as BoardView) : DEFAULT_BOARD_FILTERS.view;
    let from = validYmd(record.from);
    let to = validYmd(record.to);
    if (from && to && from > to) [from, to] = [to, from];
    return { view, mine: record.mine === true, from, to };
  } catch {
    return DEFAULT_BOARD_FILTERS;
  }
}

const ymdFormat = new Intl.DateTimeFormat("en-CA", { timeZone: MESSAGE_LOAD_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** Día de llegada en hora de Argentina, `YYYY-MM-DD`. */
export function ymdInMessageZone(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? "" : ymdFormat.format(date);
}

export function rowMatchesBoardFilters(
  row: CaseStateInput & { createdAt: string; assignedToUserId: string | null },
  filters: BoardFilters,
  currentUserId: string,
): boolean {
  const state = messageCaseState(row);
  if (filters.view === "pending" && state === "sent") return false;
  if (filters.view === "sent" && state !== "sent") return false;
  if (filters.mine && row.assignedToUserId !== currentUserId) return false;
  if (filters.from || filters.to) {
    const day = ymdInMessageZone(row.createdAt);
    if (filters.from && day < filters.from) return false;
    if (filters.to && day > filters.to) return false;
  }
  return true;
}

/** Inicio del día `YYYY-MM-DD` en Argentina (UTC-3, sin horario de verano) como instante. */
export function startOfMessageDay(ymd: string): Date | null {
  const valid = validYmd(ymd);
  return valid ? new Date(`${valid}T00:00:00.000-03:00`) : null;
}

/** Días de enviadas que trae la bandeja al abrir; las anteriores se buscan en el servidor. */
export const RECENT_SENT_DAYS = 30;

export function recentSentCutoff(now: Date): Date {
  return new Date(now.getTime() - RECENT_SENT_DAYS * 86_400_000);
}
