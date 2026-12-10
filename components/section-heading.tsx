import type { ReactNode } from "react";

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
    <div className={`flex flex-wrap items-end justify-between gap-2 ${className}`.trim()}>
      <div className="min-w-0">
        <Tag className="section-title flex items-center gap-2">
          {title}
          {count != null && count > 0 ? <span className="count">{count}</span> : null}
        </Tag>
        {description ? <p className="mt-0.5 text-[13px] text-[var(--muted)]">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
