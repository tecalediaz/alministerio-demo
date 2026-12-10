import { z } from "zod";
import type { SiteTramiteFormField } from "@/lib/site-tramites";

export const tramiteKinds = ["form", "inscripcion", "turnos", "documentos"] as const;
export type ManagedTramiteKind = typeof tramiteKinds[number];
export const tramiteKindLabels = {
  form: "Formulario",
  inscripcion: "Inscripción",
  turnos: "Turnos",
  documentos: "Descarga de documentos",
};

const slotSchema = z.object({
  id: z.string().uuid(),
  date: z.string().datetime({ offset: true }),
  location: z.string().trim().min(1).max(200),
  capacity: z.number().int().min(1).max(100000),
});
const documentSchema = z.object({
  id: z.string().uuid().optional(),
  mimeType: z.enum(["application/pdf", "image/jpeg", "image/png"]).optional(),
  fileName: z.string().max(180).optional(),
  size: z.number().int().positive().max(8 * 1024 * 1024).optional(),
  title: z.string().trim().min(1).max(160),
  url: z.string().default("").refine(value => {
    if (!value) return true;
    try { const url = new URL(value); return url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname) && /^\/api\/public\/tramites\/[0-9a-f-]+\/documents\/[0-9a-f-]+$/.test(url.pathname)); } catch { return false; }
  }, "El enlace debe empezar con https://"),
});

export const activityScheduleSchema = z.array(z.object({
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine(days => new Set(days).size === days.length),
  start: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/),
  end: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/),
}).refine(value => value.end > value.start, "El horario de fin debe ser posterior al inicio.")).max(14);

export const tramiteConfigSchema = z.object({
  activitySchedule: activityScheduleSchema.optional(),
  registration: z.object({
    capacity: z.number().int().min(1).max(100000),
    opensAt: z.string().datetime({ offset: true }).nullable().optional(),
    closesAt: z.string().datetime({ offset: true }).nullable().optional(),
    closed: z.boolean().default(false),
  }).refine(value => !value.opensAt || !value.closesAt || Date.parse(value.closesAt) > Date.parse(value.opensAt), "El cierre debe ser posterior a la apertura.").optional(),
  slots: z.array(slotSchema).max(100)
    .refine(slots => new Set(slots.map(slot => slot.id)).size === slots.length, "Las fechas no pueden repetir su identificador.")
    .default([]),
  documents: z.array(documentSchema).max(30).default([]),
});
export type TramiteConfig = z.infer<typeof tramiteConfigSchema>;

export function registrationFieldsError(fields: SiteTramiteFormField[]): string | null {
  return fields.some(field => field.name === "dni" && field.type === "dni" && field.required)
    ? null : "La inscripción necesita un campo DNI obligatorio con nombre dni para evitar inscripciones duplicadas.";
}

export const registrationDefaultFields: SiteTramiteFormField[] = [
  { id: "nombre", name: "nombre", label: "Nombre y apellido", type: "text", required: true },
  { id: "dni", name: "dni", label: "DNI", type: "dni", required: true },
  { id: "email", name: "email", label: "Correo electrónico", type: "email", required: true },
];

/** Stable reservation identifiers preserve counting and historical labels after later edits. */
export function bookingFields(config: TramiteConfig): SiteTramiteFormField[] {
  const formatter = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short",
  });
  return [
    { id: "nombre", name: "nombre", label: "Nombre y apellido", type: "text", required: true },
    { id: "dni", name: "dni", label: "DNI", type: "dni", required: true },
    { id: "email", name: "email", label: "Correo electrónico", type: "email", required: true },
    {
      id: "reserva", name: "reserva", label: "Fecha y lugar", type: "select", required: true,
      options: config.slots.map(slot => ({ value: slot.id, label: `${formatter.format(new Date(slot.date))} · ${slot.location}` })),
    },
  ];
}
