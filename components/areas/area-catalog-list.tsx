import { EmptyState } from "@/components/empty-state";
import { PendingLink } from "@/components/pending-link";
import { AREA_NEED_LABEL, type AreaRecord, type AreaSuggestion } from "@/lib/areas/catalog";
import { btnSecondary, cardClass } from "@/lib/ui/styles";

export function AreaCatalogList({
  areas,
  suggestions,
}: {
  areas: AreaRecord[];
  suggestions: AreaSuggestion[];
}) {
  return (
    <div className="mt-8 space-y-8">
      {suggestions.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--foreground)]">Sugerencias</h2>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((item) => (
              <PendingLink
                key={item.slug}
                href={`/organizacion/nueva?sugerencia=${encodeURIComponent(item.slug)}`}
                className={btnSecondary}
              >
                {item.name}
              </PendingLink>
            ))}
          </div>
        </section>
      ) : null}

      {areas.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {areas.map((area) => (
            <li key={area.id} className="min-w-0">
              <PendingLink
                href={`/organizacion/${area.id}`}
                className={`${cardClass} block h-full min-w-0 p-5 transition-colors hover:bg-[var(--muted-bg)]/40`}
              >
                <h2 className="font-semibold break-words">{area.name}</h2>
                <p className="mt-2 text-sm text-[var(--muted)]">{area.kind} · {AREA_NEED_LABEL[area.need]}</p>
              </PendingLink>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Todavía no hay áreas" />
      )}
    </div>
  );
}
