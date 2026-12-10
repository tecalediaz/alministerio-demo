"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { PendingLabel, type ButtonSpinnerVariant } from "@/components/button-spinner";

type Props = Omit<ComponentProps<typeof Link>, "children"> & {
  children: ReactNode;
  busyLabel?: ReactNode;
  variant?: ButtonSpinnerVariant;
  /** Programmatic navigations that this link did not start itself. */
  pending?: boolean;
};

function LinkLabel({ children, busyLabel, variant, pending: forced = false }: Pick<Props, "children" | "busyLabel" | "variant" | "pending">) {
  const { pending } = useLinkStatus();
  return <PendingLabel pending={pending || forced} idle={children} busyLabel={busyLabel ?? "Cargando…"} variant={variant ?? "muted"} />;
}

/** Uses the router's actual loading state and preserves native link interactions. */
export function PendingLink({ children, busyLabel, variant, pending = false, ...props }: Props) {
  return <Link {...props}><LinkLabel busyLabel={busyLabel} variant={variant} pending={pending}>{children}</LinkLabel></Link>;
}
