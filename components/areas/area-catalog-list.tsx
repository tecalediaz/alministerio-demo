import { EmptyState } from "@/components/empty-state";
import { PendingLink } from "@/components/pending-link";
import { AREA_NEED_LABEL, type AreaRecord, type AreaSuggestion } from "@/lib/areas/catalog";

export function AreaCatalogList({
  areas,
  suggestions,
}: {
  areas: AreaRecord[];
  suggestions: AreaSuggestion[];
}) {
  return (
    <div className="space-y-6">
      {areas.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table stack-sm">
            <thead>
              <tr>
                <th scope="col">Área</th>
                <th scope="col">Tipo</th>
                <th scope="col">Necesidad</th>
                <th scope="col"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {areas.map((area) => (
                <tr key={area.id}>
                  <td className="min-w-0">
                    <PendingLink
                      href={`/organizacion/${area.id}`}
                      className="font-medium break-words text-[var(--foreground)] hover:text-[var(--accent-text)] hover:underline"
                    >
                      {area.name}
                    </PendingLink>
                  </td>
                  <td data-label="Tipo" className="sm:whitespace-nowrap">{area.kind}</td>
                  <td data-label="Necesidad" className="sm:whitespace-nowrap">{AREA_NEED_LABEL[area.need]}</td>
                  <td className="cell-actions sm:w-px">
                    <PendingLink
                      href={`/organizacion/${area.id}`}
                      className="btn btn-secondary btn-sm"
                      aria-label={`Editar ${area.name}`}
                    >
                      Editar
                    </PendingLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card">
          <EmptyState
            title="Todavía no hay áreas"
            description="Las áreas son las secretarías y direcciones que se muestran en la página, con su sede y horarios."
            action={
              <PendingLink href="/organizacion/nueva" className="btn btn-secondary">
                Nueva área
              </PendingLink>
            }
          />
        </div>
      )}

      {suggestions.length > 0 ? (
        <section aria-labelledby="areas-sugeridas" className="space-y-2">
          <div>
            <h2 id="areas-sugeridas" className="section-title">Áreas sugeridas que todavía no creaste</h2>
            <p className="text-[13px] text-[var(--muted)]">Al crear una, el formulario se abre con el nombre y el tipo ya cargados.</p>
          </div>
          <ul className="card row-list">
            {suggestions.map((item) => (
              <li key={item.slug} className="row justify-between">
                <span className="min-w-0 break-words">{item.name}</span>
                <PendingLink
                  href={`/organizacion/nueva?sugerencia=${encodeURIComponent(item.slug)}`}
                  className="btn btn-secondary btn-sm shrink-0"
                  aria-label={`Crear ${item.name}`}
                >
                  Crear
                </PendingLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
