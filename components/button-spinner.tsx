"use client";

import type { ReactNode } from "react";

const VARIANT_SPIN = {
  /** Botón primario (fondo accent, texto accent-fg) */
  primary:
    "border-[var(--accent-fg)]/35 border-t-[var(--accent-fg)]",
  /** Botón destructivo (borde/texto rojo) */
  danger: "border-red-500/40 border-t-red-600 dark:border-t-red-400",
  /** Botón outline o texto oscuro sobre fondo claro */
  muted: "border-[var(--foreground)]/25 border-t-[var(--foreground)]",
} as const;

export type ButtonSpinnerVariant = keyof typeof VARIANT_SPIN;

export function ButtonSpinner({
  variant = "primary",
  className,
  size = "sm",
}: {
  variant?: ButtonSpinnerVariant;
  className?: string;
  size?: "sm" | "md";
}) {
  const sz = size === "md" ? "size-4" : "size-3.5";
  return (
    <span
      className={`inline-block shrink-0 animate-spin motion-reduce:animate-none rounded-full border-2 ${VARIANT_SPIN[variant]} ${sz} ${className ?? ""}`}
      aria-hidden
    />
  );
}

/** Contenido estándar para botones async (spinner + texto) */
export function PendingLabel({
  pending,
  idle,
  busyLabel,
  variant = "primary",
}: {
  pending: boolean;
  idle: ReactNode;
  busyLabel: ReactNode;
  variant?: ButtonSpinnerVariant;
}) {
  return (
    <span className="pending-label inline-flex items-center justify-center gap-0" aria-busy={pending} aria-live="polite">
      <span
        className={`pending-label-spinner inline-flex shrink-0 items-center overflow-hidden transition-[width,opacity,margin] duration-200 ease-out motion-reduce:transition-none ${pending ? "mr-2 w-3.5 opacity-100" : "mr-0 w-0 opacity-0"}`}
        aria-hidden
      >
        <ButtonSpinner variant={variant} />
      </span>
      {pending ? busyLabel : idle}
    </span>
  );
}
