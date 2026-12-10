
import { PendingLink } from "@/components/pending-link";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { SectionHeading } from "@/components/section-heading";
import { btnGhost, cardClass, sectionClass } from "@/lib/ui/styles";

export type HomeAgendaItem = {
  id: string;
  title: string;
  when: string;
  kindLabel: string;
};

export type HomeStat = {
  href: string;
  label: string;
  hint: string;
  value: number;
};

export type HomeAccess = {
  href: string;
  label: string;
  hint: string;
};

export type HomeViewProps = {
  greeting: string;
  firstName: string;
  dateLabel: string;
  agenda: HomeAgendaItem[];
  stats: HomeStat[];
  accesses: HomeAccess[];
  pendingSignups: number;
};

const linkSurface =
  "outline-none transition-colors hover:bg-[var(--muted-bg)]/40 focus-visible:bg-[var(--muted-bg)]/40";

export function HomeView({
  greeting,
  firstName,
  dateLabel,
  agenda,
  stats,
  accesses,
  pendingSignups,
}: HomeViewProps) {
  return (
    <div className="pb-12">
      <PageHeader title="Hoy" />

      <p className="mt-6 text-lg font-semibold tracking-tight text-[var(--foreground)] sm:text-xl">
        {greeting}, {firstName}
      </p>
      <p className="mt-1 text-sm text-[var(--muted)]">{dateLabel}</p>

      {pendingSignups > 0 ? (
        <Link
          href="/users?tab=pendientes"
          className={`mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--accent)]/10 px-4 py-3 ${linkSurface}`}
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--foreground)]">
              {pendingSignups === 1
                ? "Hay 1 alta pendiente"
                : `Hay ${pendingSignups} altas pendientes`}
            </span>
            <span className="mt-0.5 block text-sm text-[var(--muted)]">
              Revisalas en Usuarios.
            </span>
          </span>
          <span className="shrink-0 text-sm font-medium text-[var(--accent)]">
            Ir
          </span>
        </Link>
      ) : null}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-12">
        <section className="min-w-0 lg:col-span-8">
          <SectionHeading
            title="Hoy en agenda"
            count={agenda.length}
            actions={
              <PendingLink href="/al-calendario" className={btnGhost}>
                Abrir calendario
              </PendingLink>
            }
          />
          <div className={`${sectionClass} mt-4`}>
            {agenda.length === 0 ? (
              <EmptyState
                title="Nada cargado para hoy"
                description="Cuando haya eventos en el calendario, aparecen acá."
                action={
                  <PendingLink href="/al-calendario" className={btnGhost}>
                    Ir al calendario
                  </PendingLink>
                }
              />
            ) : (
              <ul>
                {agenda.map((item, index) => (
                  <li
                    key={item.id}
                    className={`flex items-baseline justify-between gap-4 px-4 py-3 ${
                      index < agenda.length - 1
                        ? "border-b border-[var(--border)]/60"
                        : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--foreground)]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        {item.kindLabel}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm tabular-nums text-[var(--muted)]">
                      {item.when}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {stats.length > 0 ? (
          <section className="min-w-0 lg:col-span-4">
            <SectionHeading title="Cifras" />
            <ul className="mt-4 flex flex-col gap-3">
              {stats.map((stat) => (
                <li key={stat.href}>
                  <Link
                    href={stat.href}
                    className={`flex items-baseline justify-between gap-4 ${cardClass} px-4 py-3 ${linkSurface}`}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-[var(--foreground)]">
                        {stat.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-[var(--muted)]">
                        {stat.hint}
                      </span>
                    </span>
                    <span className="shrink-0 text-2xl font-semibold tabular-nums tracking-tight text-[var(--foreground)]">
                      {stat.value}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {accesses.length > 0 ? (
        <section className="mt-8">
          <SectionHeading title="Accesos" />
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {accesses.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`block h-full ${cardClass} px-4 py-3 ${linkSurface}`}
                >
                  <span className="block text-sm font-medium text-[var(--foreground)]">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--muted)]">
                    {item.hint}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
