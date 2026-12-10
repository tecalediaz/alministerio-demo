import type { ReactNode } from "react";
import { badgeClass } from "@/lib/ui/styles";

type SectionHeadingProps = {
  title: string;
  description?: string;
  count?: number;
  actions?: ReactNode;
  as?: "h2" | "h3";
  className?: string;
};

export function SectionHeading({
  title,
  description,
  count,
  actions,
  as: Tag = "h2",
  className = "",
}: SectionHeadingProps) {
  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${className}`.trim()}
    >
      <div className="min-w-0">
        <Tag className="text-sm font-semibold uppercase tracking-wide text-[var(--foreground)]">
          {title}
          {count != null && count > 0 ? (
            <span className={`ml-2 align-middle ${badgeClass}`}>{count}</span>
          ) : null}
        </Tag>
        {description ? (
          <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
