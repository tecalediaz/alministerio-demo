import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  middle?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

/** Encabezado de página del dashboard. Una sola línea: título + acciones. */
export function PageHeader({
  title,
  middle,
  actions,
  className = "",
}: PageHeaderProps) {
  return (
    <header className={`flex min-h-11 items-center justify-between gap-3 ${className}`.trim()}>
      <div className="flex min-w-0 shrink items-center gap-2">
        <h1 className="truncate text-2xl font-bold tracking-tight text-[var(--foreground)] xl:text-3xl">
          {title}
        </h1>
      </div>
      {middle ? <div className="hidden min-w-0 flex-1 lg:block">{middle}</div> : null}
      {actions ? (
        <div className="header-controls flex h-11 min-w-0 shrink-0 items-center justify-end gap-2 overflow-x-auto overflow-y-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
