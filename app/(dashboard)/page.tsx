import { sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import {
  formatEventSchedule,
  pad2,
  sortDayEvents,
} from "@/components/al-calendario/calendar-month-utils";
import {
  HomeView,
  type HomeAgendaItem,
  type HomeExpiringItem,
  type HomePendingItem,
  type HomeStat,
} from "@/components/home-view";
import { getDb } from "@/db";
import { siteTramiteEmailJobs, socialAccountDocs, users } from "@/db/schema";
import { hasPermission } from "@/lib/auth/permissions";
import { loadMessageHomeSummary, type MessageHomeSummary } from "@/lib/messages/home";
import { instagramWindow, instagramWindowText } from "@/lib/meta/cases";
import { KIND_LABEL } from "@/lib/al-calendario/calendar-kinds";
import { listAlCalendarEventsInRange } from "@/lib/al-calendario/calendar-data";
import {
  CALENDAR_TZ,
  CALENDAR_TZ_OFFSET,
  todayYmdInCalendarTz,
} from "@/lib/al-calendario/dates";
import { canAccessPortfoliosArea, canManageUsers } from "@/lib/auth/roles";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { PageHeader } from "@/components/page-header";
import { getSession } from "@/lib/auth/session";
import { loadSessionUser } from "@/lib/auth/session-user";
import {AreaDashboard} from "@/components/areas/area-dashboard";
import {loadAreaDashboard} from "@/lib/area-dashboard";
import {canAccessArea} from "@/lib/auth/area-access";
import {notFound} from "next/navigation";

export const dynamic = "force-dynamic";

function todayRangeExclusive(now: Date): { start: Date; end: Date } {
  const { y, m, d } = todayYmdInCalendarTz(now);
  const start = new Date(
    `${y}-${pad2(m)}-${pad2(d)}T00:00:00.000${CALENDAR_TZ_OFFSET}`,
  );
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

function hourInCalendarTz(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: CALENDAR_TZ,
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  return Number(parts.find((p) => p.type === "hour")?.value ?? 0);
}

function greetingForHour(hour: number): string {
  if (hour < 5 || hour >= 20) return "Buenas noches";
  if (hour < 12) return "Buenos días";
  return "Buenas tardes";
}

function firstNameFrom(displayName: string | null, email: string): string {
  const name = displayName?.trim();
  if (name) return name.split(/\s+/)[0] ?? name;
  const local = email.split("@")[0]?.trim();
  return local || "equipo";
}

function capitalizeEs(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLocaleUpperCase("es-AR") + value.slice(1);
}

async function loadHomeCounts(): Promise<{ accounts: number; pending: number }> {
  const result = await getDb().execute<{ accounts: number; pending: number }>(sql`
    SELECT
      (SELECT count(*)::int FROM ${socialAccountDocs}) AS accounts,
      (SELECT count(*)::int FROM ${users} WHERE ${users.registrationStatus} = 'pending') AS pending
  `);
  const row = result.rows[0];
  const accounts = Number(row?.accounts ?? 0);
  const pending = Number(row?.pending ?? 0);
  return {
    accounts: Number.isFinite(accounts) ? accounts : 0,
    pending: Number.isFinite(pending) ? pending : 0,
  };
}

async function countFailedEmailNotices(): Promise<number> {
  const result = await getDb().execute<{ failed: number }>(sql`
    SELECT count(*)::int AS failed FROM ${siteTramiteEmailJobs} WHERE ${siteTramiteEmailJobs.status} = 'failed'
  `);
  const failed = Number(result.rows[0]?.failed ?? 0);
  return Number.isFinite(failed) ? failed : 0;
}

/** Un dato que no carga no tiene que tirar Inicio: se omite y queda registrado. */
async function orNull<T>(label: string, promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    console.error(label, error instanceof Error ? error.name : "desconocido");
    return null;
  }
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ settings?: string; area?: string }>;
}) {
  const sessionPromise = getSession();
  const catalogPromise = loadAreaOptions();
  const session = await sessionPromise;
  if (!session) redirect("/login");

  const now = new Date();
  const greeting = greetingForHour(hourInCalendarTz(now));
  const dateLabel = capitalizeEs(
    now.toLocaleDateString("es-AR", {
      timeZone: CALENDAR_TZ,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  );

  if (session.roleSlug === "area") {
    const catalog = await catalogPromise;
    const { area } = await searchParams;
    if (area && !canAccessArea(session, area, catalog)) notFound();
    try {
      // `loadSessionUser` ya lo pidió el layout: `React.cache` lo comparte, no es otra lectura.
      const [data, profile] = await Promise.all([
        loadAreaDashboard(session, area),
        loadSessionUser(session.sub),
      ]);
      return (
        <AreaDashboard
          session={session}
          catalog={catalog}
          {...data}
          selected={area}
          title={`${greeting}, ${firstNameFrom(profile?.displayName ?? null, session.email)}`}
          dateLabel={dateLabel}
        />
      );
    } catch (e) {
      console.error("Area dashboard", e);
      return (
        <div className="pb-10">
          <PageHeader title="Inicio" description={dateLabel} />
          <p role="alert" className="banner banner-danger mt-4">
            No pudimos cargar el resumen de tus áreas. Probá de nuevo.
          </p>
        </div>
      );
    }
  }

  const range = todayRangeExclusive(now);
  const showAccounts = canAccessPortfoliosArea(session);
  const showPending = canManageUsers(session);
  // Mensajes: quien tiene acceso a la bandeja. Avisos de correo: solo quien ve Avisos (Administración).
  const showMessages = hasPermission(session, "route.messages");
  const showNotices = session.roleSlug === "admin" && hasPermission(session, "route.users");
  const countsPromise = showAccounts || showPending ? loadHomeCounts() : Promise.resolve(null);
  const messagesPromise: Promise<MessageHomeSummary | null> = showMessages ? orNull("Inicio mensajes", loadMessageHomeSummary(now)) : Promise.resolve(null);
  const noticesPromise: Promise<number | null> = showNotices ? orNull("Inicio avisos", countFailedEmailNotices()) : Promise.resolve(null);
  const catalog = await catalogPromise;
  const eventsPromise = listAlCalendarEventsInRange(session, range.start, range.end, {kind:"all"}, catalog);
  const [profile, todayEvents, counts, messages, failedNotices] = await Promise.all([
    loadSessionUser(session.sub),
    eventsPromise,
    countsPromise,
    messagesPromise,
    noticesPromise,
  ]);
  const accountsCount = showAccounts ? counts?.accounts ?? 0 : null;
  const pendingCount = showPending ? counts?.pending ?? 0 : null;

  const firstName = firstNameFrom(profile?.displayName ?? null, session.email);

  const agenda: HomeAgendaItem[] = sortDayEvents(todayEvents).map((event) => ({
    id: event.id,
    title: event.title,
    when: formatEventSchedule(event),
    kindLabel: KIND_LABEL[event.kind],
  }));

  const pending: HomePendingItem[] = [];
  if (messages && messages.unanswered > 0) {
    pending.push({
      id: "mensajes-sin-respuesta",
      href: "/mensajes",
      label: "Consultas sin respuesta",
      count: messages.unanswered,
    });
  }
  if (messages && messages.ready > 0) {
    pending.push({
      id: "mensajes-listas",
      href: "/mensajes",
      label: "Respuestas listas sin enviar",
      hint: "Todavía no le llegaron a la persona",
      count: messages.ready,
    });
  }
  if (failedNotices != null && failedNotices > 0) {
    pending.push({
      id: "avisos-fallidos",
      href: "/avisos",
      label: "Avisos de correo que fallaron",
      hint: "Revisalos y reenviálos desde Avisos",
      count: failedNotices,
    });
  }
  if (pendingCount != null && pendingCount > 0) {
    pending.push({
      id: "altas-pendientes",
      href: "/users?tab=pendientes",
      label: "Altas de usuarios por aprobar",
      count: pendingCount,
    });
  }

  const expiring: HomeExpiringItem[] = (messages?.instagramSoon ?? []).flatMap((item) => {
    const igWindow = instagramWindow(item.lastInboundAt, now);
    if (!igWindow?.open) return [];
    return [{
      id: item.id,
      href: `/mensajes?abrir=${item.id}`,
      title: `M-${item.caseNumber} · ${item.socialUsername}`,
      detail: instagramWindowText(igWindow),
      urgent: igWindow.urgent,
    }];
  });

  const stats: HomeStat[] = [
    {
      href: "/al-calendario",
      label: "Eventos hoy",
      hint: "En el calendario",
      value: agenda.length,
    },
  ];
  if (accountsCount != null) {
    stats.push({
      href: "/accounts",
      label: "Cuentas",
      hint: "Documentación de redes",
      value: accountsCount,
    });
  }
  if (pendingCount != null) {
    stats.push({
      href: "/users?tab=pendientes",
      label: "Altas pendientes",
      hint: "Solicitudes por aceptar",
      value: pendingCount,
    });
  }

  return (
    <HomeView
      greeting={greeting}
      firstName={firstName}
      dateLabel={dateLabel}
      pending={pending}
      expiring={expiring}
      expiringTotal={messages?.instagramOpen ?? 0}
      agenda={agenda}
      stats={stats}
    />
  );
}
