import Link from "next/link";
import type { ReactNode } from "react";
import { IconArrowLeft } from "@/components/ui/icons";

type PageHeaderProps = {
  title: ReactNode;
  /** Contexto corto bajo el título: área, cantidad, estado. */
  description?: ReactNode;
  /** Enlace "volver" sobre el título, para pantallas de detalle. */
  backHref?: string;
  backLabel?: string;
  middle?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

/** Encabezado de página: volver, título, contexto y acciones. Las acciones bajan de línea si no entran. */
export function PageHeader({
  title,
  description,
  backHref,
  backLabel = "Volver",
  middle,
  actions,
  className = "",
}: PageHeaderProps) {
  return (
    <header className={`page-header ${className}`.trim()}>
      <div className="min-w-0">
        {backHref ? (
          <Link href={backHref} className="back-link mb-1">
            <IconArrowLeft size={14} />
            {backLabel}
          </Link>
        ) : null}
        <h1 className="page-title text-pretty">{title}</h1>
        {description ? <p className="page-subtitle">{description}</p> : null}
      </div>
      {middle ? <div className="hidden min-w-0 flex-1 lg:block">{middle}</div> : null}
      {actions ? <div className="page-actions header-controls min-w-0">{actions}</div> : null}
    </header>
  );
}
