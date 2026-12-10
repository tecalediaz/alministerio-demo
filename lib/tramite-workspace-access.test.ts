import test from 'node:test';
import assert from 'node:assert/strict';
import {sql} from 'drizzle-orm';
import {PgDialect} from 'drizzle-orm/pg-core';
import {areaTestSession} from './test-fixtures/area-session';
import {canManageAreaSede} from './auth/area-access';
import {responsibleMinisterioItems} from './area-workspace';
import {sessionMayAccessPath} from './auth/route-access';
import {canViewTramites,tramiteAreaReadWhere,tramiteResultsWhere} from './tramite-workspace-access';
const catalog=[{slug:'deportes',name:'Deportes'}];
const owner=areaTestSession('area',[{areaSlug:'deportes',canManageTramites:false,canManageContent:true}]);
test('Sede routes redirect instead of opening an editor',()=>{
 for(const role of ['area','general','redes_sistemas'] as const){const s={...owner,roleSlug:role};assert.equal(canManageAreaSede(s,'deportes',catalog),false);assert.equal(sessionMayAccessPath(s,'/areas/deportes/sede'),false);assert.equal(sessionMayAccessPath(s,'/sedes'),false);}
 assert.equal(canManageAreaSede(areaTestSession('admin'),'deportes',catalog),true);
 assert.equal(canManageAreaSede(areaTestSession('admin'),'unknown',catalog),false);
 assert.deepEqual(responsibleMinisterioItems(owner,'deportes',catalog).map(i=>i.label),['Trámites','Destacados','Preguntas frecuentes']);
});
test('reading a tramite does not require the editorial grant and does not grant editing',()=>{
 for(const role of ['area','general'] as const){const s={...owner,roleSlug:role,areaMemberships:[{areaSlug:'deportes',canManageTramites:false,canManageContent:false}]};assert.equal(canViewTramites(s),true);assert.equal(sessionMayAccessPath(s,'/tramites/11111111-2222-4333-8444-555555555555'),false);assert.equal(sessionMayAccessPath(s,'/tramites/nuevo'),false);}
 assert.equal(canViewTramites({...owner,roleSlug:'unknown'}),false);
});
test('result queries scope the submission snapshot and recheck actor and live membership',()=>{
 const q=new PgDialect().sqlToQuery(tramiteResultsWhere(owner,'11111111-2222-4333-8444-555555555555'));
 assert.match(q.sql,/site_tramite_submissions/);assert.match(q.sql,/user_area_memberships/);assert.match(q.sql,/access_version/);assert.match(q.sql,/registration_status/);
 assert.ok(q.params.includes(owner.sub));
 const area=new PgDialect().sqlToQuery(tramiteAreaReadWhere(owner,sql`'deportes'`));assert.doesNotMatch(area.sql,/can_manage_content/);
});
test('results and export exclude Programas even with a known payment identifier',()=>{
 const q=new PgDialect().sqlToQuery(tramiteResultsWhere(owner,'11111111-2222-4333-8444-555555555555'));
 assert.match(q.sql,/kind IN \('form','inscripcion','turnos','actividad','documentos'\)/);
});
