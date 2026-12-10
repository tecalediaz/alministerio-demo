import Link from "next/link";
import { retrySubmissionNotice } from "@/app/actions/submission-notices";
import { EmptyState } from "@/components/empty-state";
import { PendingSubmitButton } from "@/components/pending-submit-button";

export type NoticeRow = {
  id: string;
  recipient: string;
  status: string;
  attempts: number;
  updatedAt: string;
  updatedAtIso: string;
  lastError: string | null;
  tramiteTitle: string;
  areaName: string;
  /** Consulta de la solicitud que generó el aviso. */
  submissionHref: string;
};

const STATUS: Record<string, { label: string; badge: string }> = {
  pending: { label: "Pendiente", badge: "badge-warning" },
  processing: { label: "Enviando", badge: "badge-accent" },
  sent: { label: "Enviado", badge: "badge-success" },
  failed: { label: "Falló", badge: "badge-danger" },
};

export const NOTICE_FILTERS = [
  { key: "all", label: "Todos" },
  { key: "pending", label: "Pendientes" },
  { key: "processing", label: "Enviando" },
  { key: "sent", label: "Enviados" },
  { key: "failed", label: "Fallidos" },
] as const;

export type NoticeFilter = (typeof NOTICE_FILTERS)[number]["key"];

/** Pestañas como enlaces: el filtro lo aplica el servidor sobre todos los avisos. */
export function NoticesTable({
  jobs,
  filter,
  counts,
  filterHrefs,
  page,
}: {
  jobs: NoticeRow[];
  filter: NoticeFilter;
  counts: Record<NoticeFilter, number>;
  filterHrefs: Record<NoticeFilter, string>;
  page: number;
}) {
  return (
    <div className="space-y-3">
      <nav className="tabs" aria-label="Filtrar avisos por estado">
        {NOTICE_FILTERS.map(item => (
          <Link
            key={item.key}
            href={filterHrefs[item.key]}
            className="tab"
            aria-current={filter === item.key ? "page" : undefined}
          >
            {item.label}
            <span className={`count ${item.key === "failed" && counts.failed > 0 ? "count-alert" : ""}`.trim()}>{counts[item.key]}</span>
          </Link>
        ))}
      </nav>

      {jobs.length === 0 ? (
        <div className="card">
          <EmptyState
            title={page > 1 ? "Esta página no tiene avisos" : "No hay avisos con este estado"}
            description={page > 1 ? "Volvé a la página anterior." : "Probá con otro estado."}
            action={filter !== "all" ? <Link href={filterHrefs.all} className="btn btn-secondary btn-sm">Ver todos</Link> : undefined}
          />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table stack-sm">
            <thead>
              <tr>
                <th scope="col">Estado</th>
                <th scope="col">Formulario</th>
                <th scope="col">Destinatario</th>
                <th scope="col">Intentos</th>
                <th scope="col">Actualizado</th>
                <th scope="col">Error</th>
                <th scope="col"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {jobs.map(job => {
                const status = STATUS[job.status];
                return (
                  <tr key={job.id}>
                    <td>
                      <span className={`badge ${status?.badge ?? ""}`.trim()}>{status?.label ?? job.status}</span>
                    </td>
                    <td className="min-w-0">
                      <Link href={job.submissionHref} className="font-medium hover:underline">{job.tramiteTitle}</Link>
                      <p className="text-xs text-[var(--muted)]">{job.areaName}</p>
                    </td>
                    <td data-label="Destinatario" className="min-w-0">
                      <span className="break-all">{job.recipient}</span>
                    </td>
                    <td data-label="Intentos" className="tabular-nums">{job.attempts}</td>
                    <td data-label="Actualizado" className="sm:whitespace-nowrap">
                      <time dateTime={job.updatedAtIso}>{job.updatedAt}</time>
                    </td>
                    <td data-label={job.lastError ? "Error" : undefined} className="sm:max-w-64">
                      {job.lastError ? (
                        <span className="text-[13px] text-[var(--destructive)] sm:block sm:truncate" title={job.lastError}>{job.lastError}</span>
                      ) : (
                        <span className="text-[var(--muted)] max-sm:hidden" aria-hidden>—</span>
                      )}
                    </td>
                    <td className="cell-actions">
                      {job.status === "failed" ? (
                        <form action={retrySubmissionNotice}>
                          <input type="hidden" name="jobId" value={job.id} />
                          <PendingSubmitButton className="btn btn-secondary btn-sm" busyLabel="Reintentando…">Reintentar</PendingSubmitButton>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
