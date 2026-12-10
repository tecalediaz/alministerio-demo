import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PendingLink } from "@/components/pending-link";
import { SectionHeading } from "@/components/section-heading";
import { IconChevronRight } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";

export type HomeAgendaItem = {
  id: string;
  title: string;
  when: string;
  kindLabel: string;
};

export type HomeStat = {
  /** Sin `href` la cifra se muestra como dato, sin enlace. */
  href?: string;
  label: string;
  hint: string;
  value: number;
};

export type HomePendingItem = {
  /** Clave única: varios pendientes pueden llevar al mismo lugar. */
  id: string;
  href: string;
  label: string;
  count: number;
  /** Aclaración corta debajo del título. */
  hint?: string;
};

/** Consulta de Instagram con la ventana de 24 h abierta: se muestra cuánto queda. */
export type HomeExpiringItem = {
  id: string;
  href: string;
  title: string;
  /** "hace 3 h · quedan 21 h" */
  detail: string;
  urgent: boolean;
};

export type HomeViewProps = {
  greeting: string;
  firstName: string;
  dateLabel: string;
  /** Pendientes con contador mayor a cero. */
  pending: HomePendingItem[];
  /** Instagram por vencer (los más cercanos primero) y cuántos hay en total. */
  expiring?: HomeExpiringItem[];
  expiringTotal?: number;
  agenda: HomeAgendaItem[];
  stats: HomeStat[];
};

function StatCell({ stat }: { stat: HomeStat }) {
  const body = (
    <>
      <span className="block text-lg font-semibold leading-tight tabular-nums text-[var(--foreground)]">
        {stat.value}
      </span>
      <span className="mt-0.5 block text-[13px] font-medium text-[var(--foreground)]">
        {stat.label}
      </span>
      <span className="block text-xs text-[var(--muted)] max-sm:hidden">{stat.hint}</span>
    </>
  );
  const cell = "card block h-full px-3 py-2.5";
  if (!stat.href) return <div className={cell}>{body}</div>;
  return (
    <Link
      href={stat.href}
      className={`${cell} transition-colors hover:bg-[var(--muted-bg)]`}
    >
      {body}
    </Link>
  );
}

export function HomeView({
  greeting,
  firstName,
  dateLabel,
  pending,
  expiring = [],
  expiringTotal = 0,
  agenda,
  stats,
}: HomeViewProps) {
  return (
    <div className="pb-10">
      <PageHeader title={`${greeting}, ${firstName}`} description={dateLabel} />

      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6">
        <div className="grid min-w-0 gap-5">
          <section aria-labelledby="home-pending">
            <h2 id="home-pending" className="section-title">
              Para resolver
            </h2>
            {pending.length === 0 ? (
              <p className="mt-1 text-[13px] text-[var(--muted)]">No hay nada pendiente</p>
            ) : (
              <ul className="card row-list mt-2 overflow-hidden">
                {pending.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="row">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-[var(--foreground)]">{item.label}</span>
                        {item.hint ? <span className="block text-xs text-[var(--muted)]">{item.hint}</span> : null}
                      </span>
                      <span className="count count-alert">{item.count}</span>
                      <IconChevronRight size={16} className="shrink-0 text-[var(--muted)]" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {expiring.length > 0 ? (
            <section>
              <SectionHeading
                title="Instagram por vencer"
                description="Se puede responder hasta 24 h después del último mensaje de la persona."
                count={expiringTotal}
                actions={
                  <PendingLink href="/mensajes" className="btn btn-ghost btn-sm">
                    <ShortLabel long="Abrir Mensajes" short="Mensajes" />
                  </PendingLink>
                }
              />
              <ul className="card row-list mt-2 overflow-hidden">
                {expiring.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="row">
                      <span className="min-w-0 flex-1 text-sm font-medium text-[var(--foreground)] [overflow-wrap:anywhere]">
                        {item.title}
                      </span>
                      <span
                        className={`shrink-0 text-[13px] tabular-nums ${item.urgent ? "font-medium text-[var(--warning)]" : "text-[var(--muted)]"}`}
                      >
                        {item.detail}
                      </span>
                      <IconChevronRight size={16} className="shrink-0 text-[var(--muted)]" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <SectionHeading
              title="Agenda de hoy"
              count={agenda.length}
              actions={
                <PendingLink href="/al-calendario" className="btn btn-ghost btn-sm">
                  <ShortLabel long="Abrir calendario" short="Calendario" />
                </PendingLink>
              }
            />
            <div className="card mt-2 overflow-hidden">
              {agenda.length === 0 ? (
                <EmptyState
                  title="No hay eventos para hoy"
                  description="Los eventos del calendario con fecha de hoy aparecen acá."
                />
              ) : (
                <ul className="row-list">
                  {agenda.map((item) => (
                    <li key={item.id} className="row items-baseline">
                      <span className="w-[6.5rem] shrink-0 text-[13px] tabular-nums text-[var(--muted)]">
                        {item.when}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-[var(--foreground)] [overflow-wrap:anywhere]">
                          {item.title}
                        </span>
                        <span className="block text-xs text-[var(--muted)]">{item.kindLabel}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        {stats.length > 0 ? (
          <section className="min-w-0" aria-labelledby="home-summary">
            <h2 id="home-summary" className="section-title">
              Resumen
            </h2>
            <ul className="mt-2 grid grid-cols-2 gap-2">
              {stats.map((stat) => (
                <li key={stat.label}>
                  <StatCell stat={stat} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
