import test from 'node:test';
import assert from 'node:assert/strict';
import {areaTestSession} from '../test-fixtures/area-session';
import {canReadCalendarScope,canEditCalendarScope,resolveCalendarSelection} from './calendar-access';
import {knownSlugClause} from './calendar-scope-query';
const catalog=[{slug:'deportes',name:'Deportes'},{slug:'ninez',name:'Niñez'}];
const owner=areaTestSession('area',[{areaSlug:'deportes',canManageTramites:false},{areaSlug:'ninez',canManageTramites:false}]);
test('area calendar uses membership independently of editorial permission',()=>{
 assert.equal(canEditCalendarScope(owner,'deportes',catalog),true);
 for(const scope of [null,'economia-popular','unknown','general'])assert.equal(canReadCalendarScope(owner,scope,catalog),false);
 assert.equal(resolveCalendarSelection(owner,{kind:'general'},catalog).ok,false);
 assert.equal(resolveCalendarSelection(owner,'all',catalog).ok,false);
 assert.equal(resolveCalendarSelection(owner,{kind:'area',areaSlug:'deportes'},catalog).ok,true);
});
test('communication reads general and assigned only; operational admins manage all valid scopes',()=>{
 const reader={...owner,roleSlug:'general'};
 assert.equal(canReadCalendarScope(reader,null,catalog),true);assert.equal(canReadCalendarScope(reader,'deportes',catalog),true);
 assert.equal(canReadCalendarScope(reader,'economia-popular',catalog),false);assert.equal(canEditCalendarScope(reader,'deportes',catalog),false);
 for(const role of ['admin','redes_sistemas'] as const)for(const scope of [null,'deportes','ninez'])assert.equal(canEditCalendarScope(areaTestSession(role),scope,catalog),true);
 assert.equal(canReadCalendarScope({...owner,roleSlug:'unknown'},'deportes',catalog),false);
});
test('admin still reads an event whose area is not in the catalog',()=>{
 const admin={sub:'a',roleSlug:'admin',accessVersion:1,areaMemberships:[]};
 assert.equal(canReadCalendarScope(admin,'deportes',[]),true);
 assert.equal(canReadCalendarScope({...admin,roleSlug:'area',areaMemberships:[{areaSlug:'deportes',canManageTramites:false}]},'deportes',[]),false);
});
test('known slug clause never emits an empty IN list',()=>{
 assert.equal(knownSlugClause([]),'false');
 const clause=knownSlugClause(['deportes']);
 assert.equal(clause.split('deportes').length-1,1);
});
