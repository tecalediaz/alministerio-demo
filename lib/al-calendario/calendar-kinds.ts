export const CALENDAR_EVENT_KINDS = [
  "EFEMERIDE",
  "ACTIVIDAD",
  "CUMPLEANOS",
  "GENERAL",
] as const;

export type CalendarEventKind = (typeof CALENDAR_EVENT_KINDS)[number];

export const KIND_LABEL: Record<CalendarEventKind, string> = {
  EFEMERIDE: "Efeméride",
  ACTIVIDAD: "Actividad",
  CUMPLEANOS: "HBD",
  GENERAL: "General",
};

export const KIND_TAG_CLASS: Record<
  CalendarEventKind,
  { idle: string; selected: string }
> = {
  EFEMERIDE: {
    idle: "border-[var(--success)] text-[var(--success)] hover:bg-[var(--success-bg)]",
    selected: "bg-[var(--success-bg)] text-[var(--success)]",
  },
  ACTIVIDAD: {
    idle: "border-[var(--accent)] text-[var(--accent-text)] hover:bg-[var(--accent-bg)]",
    selected: "bg-[var(--accent-bg)] text-[var(--accent-text)]",
  },
  CUMPLEANOS: {
    idle: "border-[var(--warning)] text-[var(--warning)] hover:bg-[var(--warning-bg)]",
    selected: "bg-[var(--warning-bg)] text-[var(--warning)]",
  },
  GENERAL: {
    idle: "border-[var(--border)] text-[var(--muted)] hover:bg-[var(--muted-bg)]",
    selected: "bg-[var(--muted-bg)] text-[var(--muted)]",
  },
};

/** Fila de evento en la grilla: barra de color a la izquierda y fondo suave. */
export const KIND_CHIP_CLASS: Record<CalendarEventKind, string> = {
  EFEMERIDE: "border-l-[var(--success)] bg-[var(--success-bg)]",
  ACTIVIDAD: "border-l-[var(--accent)] bg-[var(--accent-bg)]",
  CUMPLEANOS: "border-l-[var(--warning)] bg-[var(--warning-bg)]",
  GENERAL: "border-l-[var(--muted)] bg-[var(--muted-bg)]",
};

export function isAllDayKind(kind: CalendarEventKind): boolean {
  return kind !== "ACTIVIDAD";
}

export function kindUsesAi(kind: CalendarEventKind): boolean {
  return kind !== "GENERAL";
}

export type CalendarAiSuggestion = {
  title: string;
  notes: string;
};

export type CalendarAiDraft = {
  title: string;
  notes: string;
  link: string | null;
  kind: CalendarEventKind;
  date: string;
  startTime: string | null;
  endTime: string | null;
};
