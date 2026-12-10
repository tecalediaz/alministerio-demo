import type { ReactNode } from "react";

/** Estado vacío: dice qué va acá y ofrece la acción para empezar. */
export function EmptyState({
  title,
  description,
  action,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`empty-state ${className}`.trim()}>
      <p className="text-sm font-medium text-[var(--foreground)]">{title}</p>
      {description ? <p className="max-w-md text-[13px] text-[var(--muted)]">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
