import test from 'node:test';import assert from 'node:assert/strict';
import {areaTestSession} from './test-fixtures/area-session';
import {areaDraftResetKey,areaSectionHref,resolveWorkspaceArea,responsibleMinisterioItems,snapshotAreaFormEntries} from './area-workspace';
import {ASSIGNABLE_AREAS} from './auth/area-access';
import {sessionMayAccessPath} from './auth/route-access';
const areas=ASSIGNABLE_AREAS;
const owner=areaTestSession('area',[{areaSlug:'deportes',canManageTramites:false,canManageContent:true},{areaSlug:'ninez',canManageTramites:false}]);
test('workspace uses explicit authorized area and stable contextual menu',()=>{
 assert.equal(areaSectionHref('deportes','sede'),'/pagina/sede?area=deportes');
 assert.equal(resolveWorkspaceArea(owner,'economia-popular',true,areas),null);
 assert.equal(resolveWorkspaceArea(owner,'ninez',true,areas),null);
 assert.deepEqual(responsibleMinisterioItems(owner,'deportes',areas).map(i=>i.label),['Trámites','Destacados','Preguntas frecuentes']);
 assert.deepEqual(responsibleMinisterioItems(owner,'ninez',areas).map(i=>i.label),['Trámites']);
 assert.equal(sessionMayAccessPath(owner,'/areas/ninez/sede'),false);
 assert.equal(sessionMayAccessPath(owner,'/areas/deportes/unknown'),false);
 assert.equal(sessionMayAccessPath(owner,'/areas/deportes/tramites/history'),false);
 assert.equal(sessionMayAccessPath(owner,'/pagina/tramites'),false);
 assert.equal(sessionMayAccessPath(owner,'/pagina/sede'),false);
});
test('snapshot detects hidden Select, FAQ and file changes, ignores revision bookkeeping',()=>{
 const a=new FormData();a.set('faqs','[]');a.set('areaSlug','deportes');a.set('revision','1');
 const old=snapshotAreaFormEntries(a);a.set('revision','2');assert.equal(snapshotAreaFormEntries(a),old);
 a.set('faqs','[{"question":"New"}]');assert.notEqual(snapshotAreaFormEntries(a),old);
 const before=snapshotAreaFormEntries(a);a.set('image',new File(['x'],'a.png',{type:'image/png',lastModified:1}));assert.notEqual(snapshotAreaFormEntries(a),before);
});
test('unchosen file inputs do not create a draft just because FormData gives an empty file a new timestamp',()=>{
 const a=new FormData(),b=new FormData();a.set('image',new File([],'',{lastModified:1}));b.set('image',new File([],'',{lastModified:2}));assert.equal(snapshotAreaFormEntries(a),snapshotAreaFormEntries(b));
});
test('sede draft remounts when the workspace area changes so a hidden area id is not an edit',()=>{
 assert.equal(areaDraftResetKey('sede','deportes'),areaDraftResetKey('sede','deportes'));
 assert.notEqual(areaDraftResetKey('sede','deportes'),areaDraftResetKey('sede','discapacidad'));
 assert.notEqual(areaDraftResetKey('sede','deportes'),areaDraftResetKey('faqs','deportes'));
 const saved=new FormData();saved.set('areaSlug','deportes');saved.set('address','Av. de los Fundadores 100');saved.set('hours','Lunes a jueves · 08:00–13:00 y 17:00–20:00');saved.set('revision','6');
 const afterAreaChange=new FormData();afterAreaChange.set('areaSlug','discapacidad');afterAreaChange.set('address','Av. de los Fundadores 100');afterAreaChange.set('hours','Lunes a jueves · 08:00–13:00 y 17:00–20:00');afterAreaChange.set('revision','6');
 assert.notEqual(snapshotAreaFormEntries(saved),snapshotAreaFormEntries(afterAreaChange));
 const edited=new FormData();edited.set('areaSlug','deportes');edited.set('address','Otra dirección');edited.set('hours','Lunes a jueves · 08:00–13:00 y 17:00–20:00');edited.set('revision','6');
 assert.notEqual(snapshotAreaFormEntries(saved),snapshotAreaFormEntries(edited));
});
test('editorial navigation from a tramite editor is guarded as well as contextual area pages',async()=>{
 const {shouldGuardWorkspaceNavigation}=await import('./area-workspace');
 assert.equal(shouldGuardWorkspaceNavigation('/tramites/nuevo'),true);
 assert.equal(shouldGuardWorkspaceNavigation('/tramites/abc'),true);
 assert.equal(shouldGuardWorkspaceNavigation('/pagina/tramites'),true);
 assert.equal(shouldGuardWorkspaceNavigation('/areas/deportes/sede'),true);
 assert.equal(shouldGuardWorkspaceNavigation('/accounts'),false);
});
test('multiple areas prefer an editable default without replacing an explicit read-only area',()=>{
 const s=areaTestSession('area',[{areaSlug:'deportes',canManageTramites:false,canManageContent:false},{areaSlug:'economia-popular',canManageTramites:true,canManageContent:true}]);
 assert.equal(resolveWorkspaceArea(s,undefined,false,areas)?.slug,'economia-popular');
 assert.equal(resolveWorkspaceArea(s,'deportes',false,areas)?.slug,'deportes');
});
test('areas index shows every assignable area to admin and only owned areas to everyone else',async()=>{
 const {areasForIndex,areasIndexRedirect}=await import('./area-workspace');
 const owned=[{areaSlug:'deportes',canManageTramites:true,canManageContent:true},{areaSlug:'discapacidad',canManageTramites:false,canManageContent:false},{areaSlug:'economia-popular',canManageTramites:true,canManageContent:true}];
 const responsible=areaTestSession('area',owned);
 assert.deepEqual(areasForIndex(responsible,areas).map(area=>area.slug),['deportes','discapacidad','economia-popular']);
 assert.equal(areasForIndex(responsible,areas).some(area=>area.slug==='ninez'),false);
 assert.equal(areasIndexRedirect(responsible,areas),null);
 assert.deepEqual(areasForIndex(areaTestSession('general',owned),areas).map(area=>area.slug),['deportes','discapacidad','economia-popular']);
 assert.deepEqual(areasForIndex(areaTestSession('general'),areas),[]);
 assert.equal(areasIndexRedirect(areaTestSession('area'),areas),null);
 const one=areaTestSession('area',[{areaSlug:'deportes',canManageTramites:false,canManageContent:true}]);
 assert.equal(areasIndexRedirect(one,areas),null);
 assert.equal(areasIndexRedirect(areaTestSession('general',one.areaMemberships),areas),null);
 assert.equal(areasForIndex(areaTestSession('admin'),areas).length,ASSIGNABLE_AREAS.length);
 assert.equal(areasIndexRedirect(areaTestSession('admin'),areas),'/pagina/tramites?area=todas');
 assert.equal(areasForIndex(areaTestSession('redes_sistemas'),areas).length,ASSIGNABLE_AREAS.length);
 assert.equal(areasIndexRedirect(areaTestSession('redes_sistemas'),areas),null);
});
