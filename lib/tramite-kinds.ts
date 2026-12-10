import type { SiteTramiteFormField } from "@/lib/site-tramites";

/**
 * Constantes y reglas de trámites que usa el navegador. Sin zod: el editor no debe cargar
 * el validador completo (las reglas con zod viven en `tramite-types.ts`, del lado del servidor).
 */
export const tramiteKinds = ["form", "inscripcion", "turnos", "documentos"] as const;
export type ManagedTramiteKind = typeof tramiteKinds[number];
export const tramiteKindLabels = {
  form: "Formulario",
  inscripcion: "Inscripción",
  turnos: "Turnos",
  documentos: "Descarga de documentos",
};

export const registrationDefaultFields: SiteTramiteFormField[] = [
  { id: "nombre", name: "nombre", label: "Nombre y apellido", type: "text", required: true },
  { id: "dni", name: "dni", label: "DNI", type: "dni", required: true },
  { id: "email", name: "email", label: "Correo electrónico", type: "email", required: true },
];

export const REGISTRATION_OPENS_MISSING = "Elegí la fecha de apertura o desactivá «Programar apertura».";
export const REGISTRATION_CLOSES_MISSING = "Elegí la fecha de cierre o desactivá «Programar cierre».";

/**
 * "Programar apertura/cierre" activado sin fecha llega como texto vacío (desactivado es null).
 * Devuelve el error para mostrar, o null si está bien.
 */
export function registrationScheduleError(registration: unknown): string | null {
  if (!registration || typeof registration !== "object") return null;
  const { opensAt, closesAt } = registration as { opensAt?: unknown; closesAt?: unknown };
  const missing = (value: unknown) => value !== undefined && value !== null && (typeof value !== "string" || !value.trim() || !Number.isFinite(Date.parse(value)));
  if (missing(opensAt)) return REGISTRATION_OPENS_MISSING;
  if (missing(closesAt)) return REGISTRATION_CLOSES_MISSING;
  return null;
}
