
import { PendingLink } from "@/components/pending-link";
import { PendingSubmitButton } from "@/components/pending-submit-button";
import { desc } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getDb } from "@/db";
import { siteTramiteEmailJobs } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { getUltramailConfig } from "@/lib/ultramail";
import { retrySubmissionNotice } from "@/app/actions/submission-notices";
import { parseSubmissionFilters } from "@/lib/submission-tools";
import { btnSecondary, cardClass } from "@/lib/ui/styles";

export const dynamic = "force-dynamic";
export default async function NoticesPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const session = await getSession();
  if (!session || session.roleSlug !== "admin") notFound();
  let configError: string | undefined;
  try { getUltramailConfig(); } catch (error) { configError = error instanceof Error ? error.message : "Configuración incompleta."; }
  const { page } = parseSubmissionFilters(await searchParams);
  const fetched = await getDb().select().from(siteTramiteEmailJobs).orderBy(desc(siteTramiteEmailJobs.updatedAt), desc(siteTramiteEmailJobs.id)).limit(101).offset((page - 1) * 100);
  const jobs = fetched.slice(0, 100);
  const labels: Record<string, string> = { pending: "Pendiente", processing: "Enviando", sent: "Enviado", failed: "Falló" };
  return <div className="space-y-6 pb-12"><PageHeader title="Avisos de formularios" />{configError && <p role="alert" className={`${cardClass} p-4 text-[var(--destructive)]`}>{configError}</p>}
    <div className="grid gap-4">{jobs.map((job) => <article key={job.id} className={`${cardClass} p-5`}><div className="flex flex-wrap items-center justify-between gap-3"><p className="font-semibold">{labels[job.status] ?? job.status}</p><span className="text-sm text-[var(--muted)]">{job.attempts} intentos</span></div><p className="mt-2 break-all text-sm">{job.recipient}</p><p className="mt-1 break-all font-mono text-xs">{job.submissionId}</p>{job.lastError && <p className="mt-3 text-sm text-[var(--destructive)]">{job.lastError}</p>}{job.status === "failed" && <form action={retrySubmissionNotice} className="mt-4 flex justify-end"><input type="hidden" name="jobId" value={job.id} /><PendingSubmitButton className={btnSecondary} busyLabel="Reintentando…">Reintentar aviso</PendingSubmitButton></form>}</article>)}</div>{jobs.length === 0 && <p>No hay avisos pendientes.</p>}
    <nav aria-label="Paginación de avisos" className="flex justify-end gap-3">{page > 1 && <PendingLink className={btnSecondary} href={`/avisos?pagina=${page - 1}`}>Anterior</PendingLink>}{fetched.length > 100 && <PendingLink className={btnSecondary} href={`/avisos?pagina=${page + 1}`}>Siguiente</PendingLink>}</nav>
  </div>;
}
