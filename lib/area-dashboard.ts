import 'server-only';
import {neon} from '@/db/postgres';
import {loadAreaOptions} from './areas/runtime';
import {buildAreaDashboardQuery,calendarEventOverlapsRange,type AreaDashboardSummary} from './area-dashboard-query';
import type {CalendarActor,CalendarSelection} from './al-calendario/calendar-access';
import {listAlCalendarEventsInRange} from './al-calendario/calendar-data';
import {todayYmdInCalendarTz,CALENDAR_TZ_OFFSET} from './al-calendario/dates';
export async function loadAreaDashboard(actor:CalendarActor,areaSlug?:string){
 const catalog=await loadAreaOptions();
 const q=buildAreaDashboardQuery(actor,catalog,areaSlug);if(!process.env.DATABASE_URL)throw Error('DATABASE_URL missing');
 const {y,m,d}=todayYmdInCalendarTz();const start=new Date(`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}T00:00:00${CALENDAR_TZ_OFFSET}`);
 const end=new Date(start.getTime()+86400000),later=new Date(end.getTime()+30*86400000);
 const selection:CalendarSelection=areaSlug?{kind:'area',areaSlug}:{kind:'all'};
 const [rows,span]=await Promise.all([neon(process.env.DATABASE_URL).query(q.text,q.values),listAlCalendarEventsInRange(actor,start,later,selection,catalog)]);
 const areas:AreaDashboardSummary[]=rows.map(r=>({areaSlug:String(r.areaSlug),areaName:String(r.areaName),published:Number(r.published),drafts:Number(r.drafts),requests:Number(r.requests),registrations:Number(r.registrations),bookings:Number(r.bookings)}));
 const today=span.filter(event=>calendarEventOverlapsRange(event,start,end));
 const upcoming=span.filter(event=>calendarEventOverlapsRange(event,end,later)).sort((a,b)=>a.startsAt.localeCompare(b.startsAt)||a.id.localeCompare(b.id)).slice(0,6);
 return {areas,today,upcoming};
}
