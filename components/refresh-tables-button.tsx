"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

function IconRefresh({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <polyline points="3 4 3 8 7 8" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <polyline points="21 20 21 16 17 16" />
    </svg>
  );
}

type RefreshTablesButtonProps = {
  /** Texto para lectores de pantalla */
  "aria-label"?: string;
};

export function RefreshTablesButton({
  "aria-label": ariaLabel = "Actualizar tablas",
}: RefreshTablesButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleRefresh = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
  }, [router]);

  return (
    <button
      type="button"
      onClick={handleRefresh}
      disabled={isPending}
      aria-label={ariaLabel}
      title={ariaLabel}
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--muted-bg)] hover:text-[var(--accent)] disabled:pointer-events-none disabled:opacity-50"
    >
      <IconRefresh
        className={`size-[1.35rem] transition-transform duration-300 ease-out ${
          isPending
            ? "motion-safe:animate-spin motion-reduce:animate-none"
            : "hover:scale-110 active:scale-95"
        }`}
      />
    </button>
  );
}
