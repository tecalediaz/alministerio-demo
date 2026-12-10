export const MESSAGE_LOAD_TIME_ZONE = "America/Argentina/Buenos_Aires";

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: MESSAGE_LOAD_TIME_ZONE,
  day: "numeric",
  month: "long",
  year: "numeric",
});

const timeFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: MESSAGE_LOAD_TIME_ZONE,
  timeStyle: "short",
});

export type MessageLoadInput = {
  createdAt: string | Date;
  createdByName?: string | null;
  createdByEmail?: string | null;
  socialUsername?: string | null;
  /** Los casos que llegan por Meta no los carga nadie del equipo: se dice por dónde llegaron. */
  arrivedVia?: "INSTAGRAM" | "FACEBOOK" | null;
};

export type MessageLoadDetails = {
  whoLabel: string;
  whoValue: string;
  whoNote: string | null;
  date: string;
  time: string;
};

function clean(value: string | null | undefined) {
  const text = value?.trim();
  return text ? text : null;
}

/** Quién cargó el mensaje, con fecha y hora de Argentina. No inventa un nombre. */
export function messageLoadDetails(input: MessageLoadInput): MessageLoadDetails {
  const staffName = clean(input.createdByName);
  const staffEmail = clean(input.createdByEmail);
  const contact = clean(input.socialUsername);
  const when = input.createdAt instanceof Date ? input.createdAt : new Date(input.createdAt);
  const valid = !Number.isNaN(when.getTime());

  let whoLabel = "Quién la cargó";
  let whoValue = "No quedó registrado";
  let whoNote: string | null = null;

  if (staffName) {
    whoValue = staffName;
  } else if (staffEmail) {
    whoValue = staffEmail;
    whoNote = "No tiene nombre visible. Es la cuenta del equipo con la que se cargó.";
  } else if (contact) {
    whoLabel = "Nombre en la consulta";
    whoValue = contact;
    whoNote = input.arrivedVia
      ? `Es quien escribió en la red. Llegó por ${input.arrivedVia === "INSTAGRAM" ? "Instagram" : "Facebook"}.`
      : "Es quien escribió en la red. No quedó registrado quién del equipo cargó el mensaje.";
  }

  return {
    whoLabel,
    whoValue,
    whoNote,
    date: valid ? dateFormat.format(when) : "Sin fecha",
    time: valid ? timeFormat.format(when) : "Sin hora",
  };
}
