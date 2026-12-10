import type { SiteTramiteFormField } from "./site-tramites";
import type { EmailContent } from "./email";
import { buildEmail } from "./email-layout";

export type SubmissionExportRow = {
  id: string;
  tramiteTitle: string;
  createdAt: Date;
  fieldsSnapshot: SiteTramiteFormField[];
  answers: Record<string, string>;
};

export function submissionAnswerLabel(field: SiteTramiteFormField, answer: string): string {
  if (["select", "radio"].includes(field.type)) return field.options?.find(option => option.value === answer)?.label ?? answer;
  if (field.type === "checkbox") {
    try {
      const values: unknown = JSON.parse(answer);
      if (Array.isArray(values)) return values.map(value => field.options?.find(option => option.value === value)?.label ?? String(value)).join("; ");
    } catch { /* Preserve readable historical values. */ }
  }
  return answer;
}

function csvCell(value: string) {
  const safe = /^[\s]*[=+@-]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function exportSubmissionsCsv(rows: SubmissionExportRow[]): string {
  const fieldKey = (field: SiteTramiteFormField) => JSON.stringify([field.id, field.label, field.type]);
  const fields = new Map<string, SiteTramiteFormField>();
  for (const row of rows) for (const field of row.fieldsSnapshot) {
    const key = fieldKey(field);
    if (!fields.has(key)) fields.set(key, field);
  }
  const columns = [...fields.values()];
  const lines = [["Identificador", "Trámite", "Fecha", ...columns.map((f) => f.label)].map(csvCell).join(",")];
  for (const row of rows) {
    const historical = new Map(row.fieldsSnapshot.map((f) => [fieldKey(f), f]));
    const values = columns.map((column) => {
      const field = historical.get(fieldKey(column));
      if (!field) return "";
      const answer = row.answers[field.name] ?? "";
      return submissionAnswerLabel(field, answer);
    });
    lines.push([row.id, row.tramiteTitle, row.createdAt.toISOString(), ...values].map(csvCell).join(","));
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

export type SubmissionFilters = { tramiteId?: string; start?: Date; end?: Date; page: number };
export type SubmissionSearch = { tramite?: string; desde?: string; hasta?: string; pagina?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isSubmissionId(value: string): boolean {
  return UUID.test(value);
}

function parseDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Fecha inválida.");
  const utc = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(utc.getTime()) || utc.toISOString().slice(0, 10) !== value) throw new Error("Fecha inválida.");
  return new Date(`${value}T00:00:00-03:00`);
}

export function parseSubmissionFilters(search: SubmissionSearch): SubmissionFilters {
  if (search.tramite && !UUID.test(search.tramite)) throw new Error("Trámite inválido.");
  const start = search.desde ? parseDate(search.desde) : undefined;
  const lastDay = search.hasta ? parseDate(search.hasta) : undefined;
  if (start && lastDay && start > lastDay) throw new Error("La fecha final debe ser posterior a la inicial.");
  const page = Number(search.pagina ?? 1);
  return { tramiteId: search.tramite || undefined, start, end: lastDay ? new Date(lastDay.getTime() + 86400000) : undefined, page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 1000000) : 1 };
}

export function nextEmailAttempt(attempts: number, transient: boolean, now = new Date()): Date | null {
  const delay = [1, 5, 30][attempts - 1];
  return transient && delay !== undefined ? new Date(now.getTime() + delay * 60000) : null;
}

/** Aviso al área: sin respuestas de la persona, solo qué llegó y el enlace para verla en el panel. */
export function buildSubmissionNoticeEmail(
  submission: { id: string; areaSlug: string; tramiteTitle: string; createdAt: Date },
  config: { appUrl: string; areaName?: string },
): EmailContent {
  const origin = new URL(config.appUrl);
  if (!["http:", "https:"].includes(origin.protocol)) throw new Error("URL pública inválida.");
  const resultUrl = new URL(`/areas/${encodeURIComponent(submission.areaSlug)}/solicitudes/${encodeURIComponent(submission.id)}`, origin).toString();
  const area = config.areaName ?? submission.areaSlug;
  const fecha = submission.createdAt.toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });
  return buildEmail(`Nueva solicitud: ${submission.tramiteTitle}`.slice(0, 200), [
    { kind: "p", text: `Llegó una solicitud de «${submission.tramiteTitle}» para ${area}, el ${fecha}.` },
    { kind: "p", text: "Por privacidad, este correo no incluye las respuestas. Entrá al panel para verlas." },
    { kind: "button", label: "Ver solicitud", url: resultUrl },
    { kind: "note", text: "Recibís este aviso porque este correo figura como destinatario del trámite en AlMinisterio." },
  ]);
}
