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
    idle: "border-teal-700 bg-teal-700/15 text-teal-800 hover:bg-teal-700/25 dark:border-teal-400 dark:bg-teal-400/15 dark:text-teal-200 dark:hover:bg-teal-400/25",
    selected: "bg-teal-700 font-medium text-white dark:bg-teal-500",
  },
  ACTIVIDAD: {
    idle: "border-sky-600 bg-sky-600/15 text-sky-800 hover:bg-sky-600/25 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-200 dark:hover:bg-sky-400/25",
    selected: "bg-sky-600 font-medium text-white dark:bg-sky-500",
  },
  CUMPLEANOS: {
    idle: "border-rose-600 bg-rose-600/15 text-rose-800 hover:bg-rose-600/25 dark:border-rose-400 dark:bg-rose-400/15 dark:text-rose-200 dark:hover:bg-rose-400/25",
    selected: "bg-rose-600 font-medium text-white dark:bg-rose-500",
  },
  GENERAL: {
    idle: "border-zinc-500 bg-zinc-500/15 text-zinc-700 hover:bg-zinc-500/25 dark:border-zinc-400 dark:bg-zinc-400/15 dark:text-zinc-200 dark:hover:bg-zinc-400/25",
    selected: "bg-zinc-500 font-medium text-white dark:bg-zinc-400 dark:text-zinc-950",
  },
};

export const KIND_CHIP_CLASS: Record<CalendarEventKind, string> = {
  EFEMERIDE: "border-l-teal-800 bg-teal-600 text-white hover:bg-teal-700",
  ACTIVIDAD: "border-l-sky-800 bg-sky-600 text-white hover:bg-sky-700",
  CUMPLEANOS: "border-l-rose-800 bg-rose-600 text-white hover:bg-rose-700",
  GENERAL: "border-l-zinc-700 bg-zinc-500 text-white hover:bg-zinc-600",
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
