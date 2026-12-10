import type { SiteTramiteDTO } from "@/app/actions/tramites";
import { tramiteKindLabels } from "@/lib/tramite-kinds";

type Kind = SiteTramiteDTO["kind"];

/** Nombre visible del tipo; los tipos heredados se muestran con su equivalente actual. */
export function tramiteKindLabel(kind: Kind): string {
  if (kind === "actividad") return "Turnos";
  if (kind === "pagos") return "Programa";
  return tramiteKindLabels[kind];
}

/** Cómo se llaman los envíos que recibe cada tipo. */
export function tramiteResultLabel(kind: Kind): string {
  if (kind === "inscripcion") return "Inscripciones";
  if (kind === "turnos" || kind === "actividad") return "Reservas";
  return "Solicitudes";
}

export function tramiteDateTimeLabel(value: string): string {
  return new Date(value).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    dateStyle: "medium",
    timeStyle: "short",
  });
}
