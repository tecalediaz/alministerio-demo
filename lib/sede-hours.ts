export type SedeHoursBlock = { days: number[]; start: string; end: string; secondStart?: string; secondEnd?: string };

const NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const RANGE = /((?:[01]\d|2[0-3]):[0-5]\d)–((?:[01]\d|2[0-3]):[0-5]\d)/;
const LINE = new RegExp(`^(.+?) · ${RANGE.source}(?: y ${RANGE.source})?$`);

function weekIndex(day: number) {
  return (day + 6) % 7;
}

function fold(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

function dayFromName(value: string) {
  const name = fold(value);
  const index = NAMES.findIndex((day) => fold(day) === name);
  return index === -1 ? null : index;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatSedeDays(days: number[]) {
  const ordered = [...new Set(days)].sort((a, b) => weekIndex(a) - weekIndex(b));
  const groups: number[][] = [];
  for (const day of ordered) {
    const last = groups.at(-1);
    const previous = last?.at(-1);
    if (last && previous !== undefined && weekIndex(previous) + 1 === weekIndex(day)) last.push(day);
    else groups.push([day]);
  }
  const parts = groups.map((group) => {
    if (group.length >= 3) return `${NAMES[group[0]]} a ${NAMES[group.at(-1)!]}`;
    if (group.length === 2) return `${NAMES[group[0]]} y ${NAMES[group[1]]}`;
    return NAMES[group[0]];
  });
  if (parts.length === 1) return capitalize(parts[0]);
  const last = parts.at(-1)!;
  return capitalize(`${parts.slice(0, -1).join(", ")} y ${last}`);
}

function daysFromLabel(label: string): number[] | null {
  const pieces = fold(label).split(/\s*,\s*|\s+y\s+/).filter(Boolean);
  const days: number[] = [];
  for (const piece of pieces) {
    const range = piece.match(/^(.+?)\s+a\s+(.+)$/);
    if (!range) {
      const day = dayFromName(piece);
      if (day === null || days.includes(day)) return null;
      days.push(day);
      continue;
    }
    const start = dayFromName(range[1]);
    const end = dayFromName(range[2]);
    if (start === null || end === null || weekIndex(end) <= weekIndex(start)) return null;
    for (let index = weekIndex(start); index <= weekIndex(end); index += 1) {
      const day = (index + 1) % 7;
      if (days.includes(day)) return null;
      days.push(day);
    }
  }
  return days.length ? days : null;
}

function rangeLabel(start: string, end: string) {
  return `${start}–${end}`;
}

export function formatSedeHours(blocks: SedeHoursBlock[]) {
  return blocks
    .filter((block) => block.days.length > 0)
    .map((block) => {
      const first = rangeLabel(block.start, block.end);
      const second = block.secondStart && block.secondEnd ? ` y ${rangeLabel(block.secondStart, block.secondEnd)}` : "";
      return `${formatSedeDays(block.days)} · ${first}${second}`;
    })
    .join("\n");
}

export function parseSedeHours(value: string): { blocks: SedeHoursBlock[]; legacy: string | null } {
  const trimmed = value.trim();
  if (!trimmed) return { blocks: [], legacy: null };
  const blocks: SedeHoursBlock[] = [];
  for (const line of trimmed.split("\n")) {
    const match = line.trim().match(LINE);
    const days = match ? daysFromLabel(match[1]) : null;
    if (!match || !days || !CLOCK.test(match[2]) || !CLOCK.test(match[3]) || (match[4] !== undefined && (!CLOCK.test(match[4]) || !CLOCK.test(match[5])))) return { blocks: [], legacy: trimmed };
    const previous = blocks.at(-1);
    if (previous && previous.days.join() === days.join() && !previous.secondStart && !match[4]) {
      previous.secondStart = match[2];
      previous.secondEnd = match[3];
      continue;
    }
    blocks.push({ days, start: match[2], end: match[3], ...(match[4] ? { secondStart: match[4], secondEnd: match[5] } : {}) });
  }
  return { blocks, legacy: null };
}

export function sedeHoursError(blocks: SedeHoursBlock[]) {
  const byDay = new Map<number, string[]>();
  for (const block of blocks) {
    if (!block.days.length) continue;
    const ranges = [[block.start, block.end], ...(block.secondStart && block.secondEnd ? [[block.secondStart, block.secondEnd]] : [])];
    if (ranges.some(([start, end]) => !CLOCK.test(start) || !CLOCK.test(end) || end <= start)) return "El horario de cierre tiene que ser posterior al de inicio.";
    if ((block.secondStart === undefined) !== (block.secondEnd === undefined)) return "Completá el segundo turno, o quitalo.";
    if (block.days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) return "Hay un día de atención que no es válido.";
    for (const day of block.days) {
      const saved = byDay.get(day) ?? [];
      saved.push(...ranges.map(([start, end]) => `${start}–${end}`));
      byDay.set(day, saved);
    }
  }
  for (const [day, ranges] of byDay) {
    const ordered = [...ranges].sort();
    for (let index = 1; index < ordered.length; index += 1) {
      if (ordered[index].slice(0, 5) < ordered[index - 1].slice(6)) return `El ${NAMES[day]} tiene dos horarios que se superponen.`;
    }
  }
  return null;
}

export function validateStoredSedeHours(value: string) {
  const parsed = parseSedeHours(value);
  if (parsed.legacy) return null;
  return sedeHoursError(parsed.blocks);
}
