import type { ReactNode } from "react";
import { formatArPhoneDisplay } from "@/lib/phone-ar";

/** 24 h y zona AR: mismo texto en SSR y en el navegador. */
const ALTA_FORMAT = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/Argentina/Buenos_Aires",
});

type RowProps = {
  label: string;
  children: ReactNode;
};

function DetailRow({ label, children }: RowProps) {
  return (
    <div className="min-w-0 rounded-lg bg-[var(--background)]/50 px-3 py-2.5 ring-1 ring-[var(--border)]/40 sm:bg-transparent sm:px-0 sm:py-0 sm:ring-0">
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
        {label}
      </dt>
      <dd className="mt-1 break-words text-[15px] leading-snug text-[var(--foreground)] sm:mt-0.5 sm:text-sm">
        {children}
      </dd>
    </div>
  );
}

type Props = {
  email: string;
  displayName: string | null;
  phone: string | null;
  createdAt: Date;
  /** Si viene, se muestra fila “Rol”. */
  roleLabel?: string;
  /** Oculta el título con el correo y lo muestra en la rejilla (p. ej. fila desplegable en móvil). */
  hideEmailHeading?: boolean;
};

export function UserAccountDetails({
  email,
  displayName,
  phone,
  createdAt,
  roleLabel,
  hideEmailHeading = false,
}: Props) {
  const name = displayName?.trim() || "—";
  const phoneStr = formatArPhoneDisplay(phone) || "—";
  const alta = ALTA_FORMAT.format(createdAt);

  return (
    <div>
      {!hideEmailHeading ? (
        <p className="truncate text-base font-semibold text-[var(--foreground)] sm:text-sm lg:text-base">
          {email}
        </p>
      ) : null}
      <dl
        className={
          hideEmailHeading
            ? "grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-1 lg:grid-cols-3 lg:gap-x-6"
            : "mt-3 grid grid-cols-1 gap-2 sm:mt-4 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-1 lg:grid-cols-3 lg:gap-x-6"
        }
      >
        <DetailRow label="Nombre visible">{name}</DetailRow>
        <DetailRow label="Celular">
          <span className="tabular-nums">{phoneStr}</span>
        </DetailRow>
        {roleLabel != null && roleLabel !== "" ? (
          <DetailRow label="Rol">{roleLabel}</DetailRow>
        ) : null}
        <DetailRow label="Alta en el sistema">
          <span className="tabular-nums">{alta}</span>
        </DetailRow>
      </dl>
    </div>
  );
}
