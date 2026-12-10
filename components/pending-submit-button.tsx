"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps, ReactNode } from "react";
import { PendingLabel, type ButtonSpinnerVariant } from "@/components/button-spinner";

export function PendingSubmitButton({ children, busyLabel = "Guardando…", variant = "muted", disabled, ...props }:
  Omit<ComponentProps<"button">, "children"> & { children: ReactNode; busyLabel?: string; variant?: ButtonSpinnerVariant }) {
  const { pending } = useFormStatus();
  return <button {...props} type="submit" disabled={pending || disabled} aria-busy={pending}>
    <PendingLabel pending={pending} idle={children} busyLabel={busyLabel} variant={variant} />
  </button>;
}
