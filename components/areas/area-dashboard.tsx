import Link from "next/link";
import { formatEventSchedule, sortDayEvents } from "@/components/al-calendario/calendar-month-utils";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PendingLink } from "@/components/pending-link";
import { SectionHeading } from "@/components/section-heading";
import { ShortLabel } from "@/components/ui/label";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import { CALENDAR_TZ } from "@/lib/al-calendario/dates";
import { AREA_DASHBOARD_RECENT_DAYS, type AreaDashboardSummary } from "@/lib/area-dashboard-query";
import { areaSubmissionsHref } from "@/lib/area-submissions-access";
import type { AreaOption } from "@/lib/areas/catalog";
import { canAccessArea, canManageAreaContent } from "@/lib/auth/area-access";
import type { SessionPayload } from "@/lib/auth/session";

type Props = {
  session: SessionPayload;
  areas: AreaDashboardSummary[];
  catalog: readonly AreaOption[];
  today: AlCalendarEventDTO[];
  upcoming: AlCalendarEventDTO[];
  selected?: string;
  /** Saludo y fecha para el encabezado; sin ellos el título es "Inicio". */
  title?: string;
  dateLabel?: string;
};

function upcomingWhen(event: AlCalendarEventDTO): string {
  return new Date(event.startsAt).toLocaleString("es-AR", {
    timeZone: CALENDAR_TZ,
    day: "numeric",
    month: "short",
    ...(event.allDay ? {} : { hour: "2-digit", minute: "2-digit" }),
  });
}

function EventList({
  events,
  when,
  emptyTitle,
  emptyDescription,
}: {
  events: AlCalendarEventDTO[];
  when: (event: AlCalendarEventDTO) => string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  return (
    <div className="card mt-2 overflow-hidden">
      {events.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <ul className="row-list">
          {events.map((event) => (
            <li key={event.id} className="row items-baseline">
              <span className="w-[6.5rem] shrink-0 text-[13px] tabular-nums text-[var(--muted)]">
                {when(event)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-[var(--foreground)] [overflow-wrap:anywhere]">
                  {event.title}
                </span>
                <span className="block text-xs text-[var(--muted)]">{event.areaName}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AreaDashboard({
  session,
  areas,
  catalog,
  today,
  upcoming,
  selected,
  title = "Inicio",
  dateLabel,
}: Props) {
  const options = catalog.filter((area) => canAccessArea(session, area.slug, catalog));

  return (
    <div className="pb-10">
      <PageHeader title={title} description={dateLabel} />

      {options.length > 1 ? (
        <nav aria-label="Filtrar resumen por área" className="tabs mt-3">
          <PendingLink
            href="/"
            className="tab"
            aria-current={!selected ? "page" : undefined}
            busyLabel="Todas"
          >
            Todas
          </PendingLink>
          {options.map((area) => (
            <PendingLink
              key={area.slug}
              href={`/?area=${area.slug}`}
              className="tab"
              aria-current={selected === area.slug ? "page" : undefined}
              busyLabel={area.name}
            >
              {area.name}
            </PendingLink>
          ))}
        </nav>
      ) : null}

      <section className="mt-4" aria-labelledby="area-home-areas">
        <h2 id="area-home-areas" className="section-title">
          Tus áreas
        </h2>
        {areas.length === 0 ? (
          <div className="card mt-2">
            <EmptyState
              title="No tenés áreas asignadas"
              description="Consultá con Administración para que te asignen una."
            />
          </div>
        ) : (
          <ul className={`mt-2 grid gap-3 ${areas.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {areas.map((area) => {
              const manages = canManageAreaContent(session, area.areaSlug, catalog);
              const submissionsHref = areaSubmissionsHref(area.areaSlug);
              // Lo recibido enlaza a la consulta de solicitudes del área.
              const figures: readonly (readonly [string, number, string | null])[] = [
                ["Publicados", area.published, null],
                ["Borradores", area.drafts, null],
                ["Solicitudes", area.requests, submissionsHref],
                ["Inscripciones", area.registrations, submissionsHref],
                ["Reservas", area.bookings, submissionsHref],
              ];
              return (
                <li key={area.areaSlug} className="card min-w-0">
                  <div className="card-head flex-wrap gap-y-1">
                    <h3 className="min-w-0 text-sm font-semibold text-[var(--foreground)] [overflow-wrap:anywhere]">
                      {area.areaName}
                    </h3>
                    <PendingLink
                      href={submissionsHref}
                      className={`${manages ? "badge badge-accent" : "badge"} hover:underline`}
                      busyLabel="Abriendo…"
                    >
                      {manages ? "Gestionás contenido" : "Solo consulta"}
                    </PendingLink>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-5 gap-y-1.5 px-3.5 py-3 sm:grid-cols-5 sm:gap-x-3">
                    {figures.map(([label, value, href]) => (
                      <div
                        key={label}
                        className="flex min-w-0 items-baseline justify-between gap-2 sm:flex-col-reverse sm:items-start sm:justify-start sm:gap-0"
                      >
                        <dt className="truncate text-[13px] text-[var(--muted)] sm:text-xs">{label}</dt>
                        <dd className="text-sm font-semibold tabular-nums text-[var(--foreground)] sm:text-lg sm:leading-tight">
                          {href ? (
                            <Link href={href} className="hover:underline" aria-label={`${value} ${label.toLocaleLowerCase("es-AR")}: ver solicitudes`}>
                              {value}
                            </Link>
                          ) : (
                            value
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="border-t border-[var(--border-soft)] px-3.5 py-2 text-xs text-[var(--muted)]">
                    Lo recibido cuenta los últimos {AREA_DASHBOARD_RECENT_DAYS} días.{" "}
                    <PendingLink href={submissionsHref} className="font-medium text-[var(--accent)] hover:underline">
                      <ShortLabel long="Ver todas las solicitudes" short="Ver solicitudes" />
                    </PendingLink>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <section className="min-w-0">
          <SectionHeading
            title="Agenda de hoy"
            count={today.length}
            actions={
              <PendingLink href="/al-calendario" className="btn btn-ghost btn-sm">
                <ShortLabel long="Abrir calendario" short="Calendario" />
              </PendingLink>
            }
          />
          <EventList
            events={sortDayEvents(today)}
            when={formatEventSchedule}
            emptyTitle="No hay eventos para hoy"
            emptyDescription="Los eventos de tus áreas con fecha de hoy aparecen acá."
          />
        </section>
        <section className="min-w-0">
          <SectionHeading title="Próximos eventos" count={upcoming.length} />
          <EventList
            events={upcoming}
            when={upcomingWhen}
            emptyTitle="No hay eventos próximos"
            emptyDescription="Acá se listan los eventos de los próximos 30 días."
          />
        </section>
      </div>
    </div>
  );
}
