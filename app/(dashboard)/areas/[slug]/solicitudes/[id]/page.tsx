import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { tramiteDateTimeLabel, tramiteKindLabel } from "@/components/tramites/tramite-labels";
import { ShortLabel } from "@/components/ui/label";
import { getAreaSubmission } from "@/lib/area-submissions";
import { areaSubmissionsHref, canViewAreaSubmissions } from "@/lib/area-submissions-access";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { getSession } from "@/lib/auth/session";
import { paginaWebOpenTo } from "@/lib/pagina-web";
import { registeredPersonName, registrationCode } from "@/lib/registration-receipt";
import { isSubmissionId, submissionAnswerLabel } from "@/lib/submission-tools";

export const dynamic = "force-dynamic";

/** Detalle de una solicitud (solo lectura). Es el destino de los enlaces de los correos de aviso. */
export default async function AreaSubmissionPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(areaSubmissionsHref(slug, id))}`);
  const areas = await loadAreaOptions();
  if (!canViewAreaSubmissions(session, slug, areas) || !isSubmissionId(id)) notFound();
  const row = await getAreaSubmission(slug, id);
  if (!row) notFound();

  const areaName = areas.find((area) => area.slug === slug)?.name ?? slug;
  const createdAt = row.createdAt.toISOString();
  const name = registeredPersonName(row.fieldsSnapshot, row.answers);
  const reference = row.kind === "inscripcion" ? registrationCode(row.id) : row.id;
  // Administración puede abrir el trámite completo en Página Web.
  const workspaceHref = paginaWebOpenTo(session.roleSlug)
    ? `/tramites/${row.tramiteId}?area=${encodeURIComponent(slug)}&solicitud=${encodeURIComponent(row.id)}#solicitud-${row.id}`
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-12">
      <PageHeader
        title={name || "Solicitud recibida"}
        description={`${row.tramiteTitle} · ${areaName}`}
        backHref={`${areaSubmissionsHref(slug)}?tramite=${encodeURIComponent(row.tramiteId)}`}
        backLabel="Solicitudes"
        actions={
          workspaceHref ? (
            <Link href={workspaceHref} className="btn btn-secondary">
              <ShortLabel long="Abrir en Página Web" short="Página Web" />
            </Link>
          ) : null
        }
      />

      <section className="card" aria-labelledby="solicitud-datos">
        <div className="card-head">
          <h2 id="solicitud-datos" className="section-title">Respuestas</h2>
          <span className="badge">Solo consulta</span>
        </div>
        <dl className="grid gap-x-6 gap-y-3 px-3.5 py-3 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs text-[var(--muted)]">Recibida</dt>
            <dd className="text-sm"><time dateTime={createdAt}>{tramiteDateTimeLabel(createdAt)}</time></dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-[var(--muted)]">Tipo</dt>
            <dd className="text-sm">{tramiteKindLabel(row.kind)}</dd>
          </div>
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-xs text-[var(--muted)]">{row.kind === "inscripcion" ? "Código de inscripción" : "Identificador"}</dt>
            <dd className="break-all font-mono text-sm">{reference}</dd>
          </div>
        </dl>
        <dl aria-label="Respuestas de la solicitud" className="grid gap-x-6 gap-y-3 border-t border-[var(--border-soft)] px-3.5 py-3 sm:grid-cols-2">
          {row.fieldsSnapshot.map((field) => (
            <div key={field.id} className="min-w-0">
              <dt className="text-xs text-[var(--muted)]">{field.label}</dt>
              <dd className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
                {submissionAnswerLabel(field, row.answers[field.name] ?? "") || "—"}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
