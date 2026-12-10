import test from 'node:test';import assert from 'node:assert/strict';
import {areaTestSession} from './test-fixtures/area-session';
import {buildAreaDashboardQuery,calendarEventOverlapsRange} from './area-dashboard-query';
import {defaultSessionPath} from './auth/area-access';
const actor=areaTestSession('area',[{areaSlug:'deportes',canManageTramites:false}]);
const areas=[{slug:'deportes',name:'Deportes'},{slug:'ninez',name:'Niñez'}];
test('dashboard requires authorized filter and independent aggregates using submission snapshot',()=>{
 assert.throws(()=>buildAreaDashboardQuery(actor,areas,'economia-popular'));
 const q=buildAreaDashboardQuery(actor,areas);
 assert.match(q.text,/s.area_slug/);assert.match(q.text,/registration_status/);assert.match(q.text,/access_version/);
 assert.match(q.text,/archived_at IS NULL/);assert.match(q.text,/deleted_at IS NULL/);
 assert.equal(defaultSessionPath(actor),'/');assert.equal(defaultSessionPath({...actor,areaMemberships:[]}),'/');
});
test('un evento de un día entra en hoy y en los próximos si cruza la medianoche',()=>{
 const start=new Date('2026-11-17T03:00:00.000Z');
 const end=new Date('2026-11-18T03:00:00.000Z');
 const later=new Date('2026-12-18T03:00:00.000Z');
 const spans= {startsAt:'2026-11-17T18:00:00.000Z',endsAt:'2026-11-18T18:00:00.000Z'};
 assert.equal(calendarEventOverlapsRange(spans,start,end),true);
 assert.equal(calendarEventOverlapsRange(spans,end,later),true);
 const yesterday={startsAt:'2026-11-16T12:00:00.000Z',endsAt:null};
 assert.equal(calendarEventOverlapsRange(yesterday,start,end),false);
 const point={startsAt:'2026-11-17T15:00:00.000Z',endsAt:null};
 assert.equal(calendarEventOverlapsRange(point,start,end),true);
 assert.equal(calendarEventOverlapsRange(point,end,later),false);
 const boundary={startsAt:end.toISOString(),endsAt:null};
 assert.equal(calendarEventOverlapsRange(boundary,start,end),false);
});
