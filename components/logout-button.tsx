"use client";

import { logoutAction } from "@/app/actions/auth";
import { PendingSubmitButton } from "@/components/pending-submit-button";

export function LogoutButton({
  compact,
  formClassName = "",
}: {
  compact?: boolean;
  /** Ej. min-w-0 w-full para ocupar la primera columna de un grid. */
  formClassName?: string;
}) {
  return (
    <form
      action={logoutAction}
      className={`${compact ? "flex justify-center" : ""} ${formClassName}`.trim()}
    >
      <PendingSubmitButton
        busyLabel={compact ? "" : "Cerrando…"}
        variant="danger"
        aria-label="Cerrar sesión"
        title={compact ? "Cerrar sesión" : undefined}
        className={
          compact
            ? "flex size-11 items-center justify-center rounded-md text-[var(--destructive)] outline-none transition-colors duration-200 hover:bg-[var(--destructive)]/10 focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            : "inline-flex min-h-11 w-full items-center whitespace-nowrap rounded-md px-2 py-2 text-left text-sm font-medium text-[var(--destructive)] outline-none transition-colors duration-200 hover:bg-[var(--destructive)]/10 focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        }
      >
        {compact ? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" x2="9" y1="12" y2="12" />
          </svg>
        ) : (
          "Cerrar sesión"
        )}
      </PendingSubmitButton>
    </form>
  );
}
