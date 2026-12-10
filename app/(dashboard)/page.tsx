import { sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import {
  formatEventSchedule,
  pad2,
  sortDayEvents,
} from "@/components/al-calendario/calendar-month-utils";
import {
  HomeView,
  type HomeAccess,
  type HomeAgendaItem,
  type HomeStat,
} from "@/components/home-view";
import { getDb } from "@/db";
import { socialAccountDocs, users } from "@/db/schema";
import { KIND_LABEL } from "@/lib/al-calendario/calendar-kinds";
import { listAlCalendarEventsInRange } from "@/lib/al-calendario/calendar-data";
import {
  CALENDAR_TZ,
  CALENDAR_TZ_OFFSET,
  todayYmdInCalendarTz,
} from "@/lib/al-calendario/dates";
import {
  canAccessDifusion,
  canAccessMessages,
  canAccessPortfoliosArea,
  canManageUsers,
} from "@/lib/auth/roles";
import { canAccessPaginaWeb, defaultPaginaHref } from "@/lib/pagina-web";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { canManageAreaCatalog } from "@/lib/areas/catalog";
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

export default async function HomePage({ searchParams }: { searchParams: Promise<{ settings?: string;area?:string }> }) {
  const sessionPromise = getSession();
  const catalogPromise = loadAreaOptions();
  const session = await sessionPromise;
  if (!session) redirect("/login");
  if (session.roleSlug === "area") {
    const catalog = await catalogPromise;
    const {area}=await searchParams;
    if(area&&!canAccessArea(session,area,catalog))notFound();
    try{const data=await loadAreaDashboard(session,area);return <AreaDashboard session={session} catalog={catalog} {...data} selected={area}/>;}
    catch(e){console.error('Area dashboard',e);return <div className="space-y-5"><h1 className="text-2xl font-bold">Hoy</h1><p role="alert">No pudimos cargar el resumen de tus áreas. Intentá nuevamente.</p></div>;}
  }
  const now = new Date();
  const range = todayRangeExclusive(now);
  const showAccounts = canAccessPortfoliosArea(session);
  const showPending = canManageUsers(session);
  const showDifusion = canAccessDifusion(session);
  const countsPromise = showAccounts || showPending ? loadHomeCounts() : Promise.resolve(null);
  const catalog = await catalogPromise;
  const eventsPromise = listAlCalendarEventsInRange(session, range.start, range.end, {kind:"all"}, catalog);
  const [profile, todayEvents, counts] = await Promise.all([
    loadSessionUser(session.sub),
    eventsPromise,
    countsPromise,
  ]);
  const accountsCount = showAccounts ? counts?.accounts ?? 0 : null;
  const pendingCount = showPending ? counts?.pending ?? 0 : null;

  const firstName = firstNameFrom(profile?.displayName ?? null, session.email);
  const dateLabel = capitalizeEs(
    now.toLocaleDateString("es-AR", {
      timeZone: CALENDAR_TZ,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  );

  const agenda: HomeAgendaItem[] = sortDayEvents(todayEvents).map((event) => ({
    id: event.id,
    title: event.title,
    when: formatEventSchedule(event),
    kindLabel: KIND_LABEL[event.kind],
  }));

  const stats: HomeStat[] = [];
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
  stats.push({
    href: "/al-calendario",
    label: "Eventos hoy",
    hint: "En el calendario",
    value: agenda.length,
  });

  const accesses: HomeAccess[] = [
    { href: "/al-calendario", label: "Calendario", hint: "Agenda institucional" },
  ];
  if (showAccounts) {
    accesses.push({
      href: "/accounts",
      label: "Cuentas",
      hint: "Fichas de redes",
    });
  }
  if (canAccessMessages(session)) {
    accesses.push({ href: "/mensajes", label: "Mensajes", hint: "Consultas de redes" });
  }
  if (showDifusion) {
    accesses.push({
      href: "/difusion",
      label: "Difusión",
      hint: "Mensajes para WhatsApp",
    });
  }
  if (canManageAreaCatalog(session.roleSlug)) {
    accesses.push({
      href: "/organizacion",
      label: "Áreas",
      hint: "Catálogo del sitio",
    });
  }
  if (canAccessPaginaWeb(session, catalog)) {
    accesses.push({
      href: defaultPaginaHref(session, catalog),
      label: "Página Web",
      hint: "Trámites, destacados y contenido del sitio",
    });
  }
  if (showPending) {
    accesses.push({
      href: "/users",
      label: "Usuarios",
      hint: "Cuentas del equipo",
    });
  }

  return (
    <HomeView
      greeting={greetingForHour(hourInCalendarTz(now))}
      firstName={firstName}
      dateLabel={dateLabel}
      agenda={agenda}
      stats={stats}
      accesses={accesses}
      pendingSignups={pendingCount ?? 0}
    />
  );
}
