import type { ReactNode } from "react";
import { formatArPhoneDisplay } from "@/lib/phone-ar";

/** 24 h y zona AR: mismo texto en SSR y en el navegador. */
const DATE_TIME_FORMAT = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/Argentina/Buenos_Aires",
});

const DATE_FORMAT = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "America/Argentina/Buenos_Aires",
});

/** Fecha y hora de alta o de solicitud. */
export function formatUserDateTime(date: Date): string {
  return DATE_TIME_FORMAT.format(date);
}

/** Fecha corta para la tabla. */
export function formatUserDate(date: Date): string {
  return DATE_FORMAT.format(date);
}

export function formatUserPhone(phone: string | null): string {
  return formatArPhoneDisplay(phone) || "";
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 py-1.5">
      <dt className="text-[13px] text-[var(--muted)]">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-[var(--foreground)]">{children}</dd>
    </div>
  );
}

type Props = {
  email: string;
  displayName: string | null;
  phone: string | null;
  createdAt: Date;
  /** Etiqueta de la fecha: "Alta" para activos, "Solicitud" para pendientes. */
  dateLabel?: string;
};

/** Datos de la cuenta como lista de lectura. */
export function UserAccountDetails({
  email,
  displayName,
  phone,
  createdAt,
  dateLabel = "Alta",
}: Props) {
  return (
    <dl className="divide-y divide-[var(--border-soft)]">
      <DetailRow label="Nombre visible">{displayName?.trim() || "—"}</DetailRow>
      <DetailRow label="Email">{email}</DetailRow>
      <DetailRow label="Celular">
        <span className="tabular-nums">{formatUserPhone(phone) || "—"}</span>
      </DetailRow>
      <DetailRow label={dateLabel}>
        <span className="tabular-nums">{formatUserDateTime(createdAt)}</span>
      </DetailRow>
    </dl>
  );
}
