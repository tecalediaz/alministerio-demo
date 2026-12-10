import type { ReactNode } from "react";

/** Campo de formulario: etiqueta arriba, control, ayuda y error debajo. */
export function Field({
  label,
  htmlFor,
  help,
  error,
  optional,
  children,
  className = "",
}: {
  label: ReactNode;
  htmlFor?: string;
  help?: ReactNode;
  error?: ReactNode;
  /** Marca "(opcional)" junto a la etiqueta. */
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`.trim()}>
      <label htmlFor={htmlFor} className="field-label">
        {label}
        {optional ? <span className="font-normal text-[var(--muted)]"> (opcional)</span> : null}
      </label>
      {children}
      {help && !error ? <p className="field-help">{help}</p> : null}
      {error ? <p role="alert" className="field-error">{error}</p> : null}
    </div>
  );
}
