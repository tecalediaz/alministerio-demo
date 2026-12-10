import {canAccessArea} from '@/lib/auth/area-access';
import {loadAreaOptions} from '@/lib/areas/runtime';
import {canMutateAlCalendario} from '@/lib/auth/roles';
import { listAlCalendarEventsForYearAction } from "@/app/actions/al-calendar-events";
import { AlCalendarioClient } from "@/components/al-calendario/al-calendario-client";
import type { AlCalendarEventDTO } from "@/lib/al-calendario/calendar-data";
import { todayYmdInCalendarTz } from "@/lib/al-calendario/dates";
import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function AlCalendarioPage() {
  const today = todayYmdInCalendarTz();
  const year = today.y;
  const month = today.m;

  const sessionPromise = getSession();
  const areasPromise = loadAreaOptions();
  const eventsPromise = listAlCalendarEventsForYearAction(year);

  const [session, areas] = await Promise.all([sessionPromise, areasPromise]);
  if (!session) redirect("/login");

  let loadError: string | null = null;
  let initialEvents: AlCalendarEventDTO[] = [];

  const res = await eventsPromise;
  if (res && "ok" in res && res.ok) {
    initialEvents = res.events;
  } else if (res && "error" in res) {
    loadError = res.error;
  }

  return (
    <AlCalendarioClient
      areaOptions={areas.filter(a=>canAccessArea(session,a.slug,areas)).map(a=>({slug:a.slug,name:a.name}))}
      canUseGeneral={session.roleSlug!=='area'}
      canCreate={canMutateAlCalendario(session)}
      initialSelection={{kind:'all'}}
      initialYear={year}
      initialMonth={month}
      initialEvents={initialEvents}
      loadError={loadError}
    />
  );
}
