import test from 'node:test';
import assert from 'node:assert/strict';
import {areaTestSession} from './test-fixtures/area-session';
import {
  canAccessPaginaSection,
  canAccessPaginaWeb,
  defaultPaginaHref,
  defaultPaginaScope,
  paginaHref,
  paginaHrefForScopeChange,
  paginaReturnHref,
  paginaScopeOptions,
  parsePaginaScope,
  parsePaginaSection,
  resolvePaginaLocation,
  visiblePaginaTabs,
} from './pagina-web';

const catalog = [
  {slug:'deportes',name:'Secretaría de Deporte Comunitario'},
  {slug:'ninez',name:'Subsecretaría de Niñez, Adolescencia y Familia'},
];

const owner = areaTestSession('area',[
  {areaSlug:'deportes',canManageTramites:false,canManageContent:true},
  {areaSlug:'ninez',canManageTramites:false},
]);

test('admin and redes see Inicio, every area and Todas las áreas',() => {
  const admin = areaTestSession('admin');
  const values = paginaScopeOptions(admin,catalog).map((option) => option.value);
  assert.equal(values[0],'inicio');
  assert.equal(values.at(-1),'todas');
  assert.deepEqual(values,['inicio','deportes','ninez','todas']);
  assert.equal(canAccessPaginaWeb(admin,catalog),true);
  assert.equal(canAccessPaginaWeb(areaTestSession('redes_sistemas'),catalog),false);
  assert.equal(defaultPaginaHref(areaTestSession('redes_sistemas'),catalog),'/');
  assert.deepEqual(defaultPaginaScope(admin,catalog),{kind:'todas'});
  assert.equal(defaultPaginaHref(admin,catalog),'/pagina/tramites?area=todas');
});

test('responsible only sees assigned areas and enters the first one on Trámites',() => {
  const values = paginaScopeOptions(owner,catalog).map((option) => option.value);
  assert.deepEqual(values,['deportes','ninez']);
  assert.match(paginaScopeOptions(owner,catalog)[0].label,/Gestionar contenido/);
  assert.match(paginaScopeOptions(owner,catalog)[1].label,/Solo consulta/);
  assert.equal(defaultPaginaHref(owner,catalog),'/');
  assert.equal(canAccessPaginaWeb(owner,catalog),false);
  assert.equal(canAccessPaginaWeb(areaTestSession('area'),catalog),false);
});

test('tabs follow the current scope and the same grants as today',() => {
  const admin = areaTestSession('admin');
  assert.equal(parsePaginaSection('sede'),'sede');
  assert.deepEqual(visiblePaginaTabs(admin,{kind:'inicio'},catalog).map((tab) => tab.id),['destacados']);
  assert.deepEqual(visiblePaginaTabs(admin,{kind:'todas'},catalog).map((tab) => tab.id),['tramites','destacados','programas']);
  assert.deepEqual(visiblePaginaTabs(admin,{kind:'area',slug:'deportes'},catalog).map((tab) => tab.id),['tramites','destacados','preguntas-frecuentes','programas']);
  assert.deepEqual(visiblePaginaTabs(areaTestSession('redes_sistemas'),{kind:'area',slug:'deportes'},catalog).map((tab) => tab.id),['tramites','destacados','preguntas-frecuentes','programas']);
  assert.deepEqual(visiblePaginaTabs(owner,{kind:'area',slug:'deportes'},catalog).map((tab) => tab.id),['tramites','destacados','preguntas-frecuentes']);
  assert.deepEqual(visiblePaginaTabs(owner,{kind:'area',slug:'ninez'},catalog).map((tab) => tab.id),['tramites']);
  assert.deepEqual(visiblePaginaTabs(owner,{kind:'inicio'},catalog),[]);
  const communication = areaTestSession('general',owner.areaMemberships);
  assert.deepEqual(paginaScopeOptions(communication,catalog).map((option) => option.value),['deportes','ninez']);
  assert.deepEqual(visiblePaginaTabs(communication,{kind:'area',slug:'deportes'},catalog).map((tab) => tab.id),['tramites']);
  assert.equal(canAccessPaginaSection(communication,'destacados',catalog),false);
  assert.equal(canAccessPaginaSection(owner,'destacados',catalog),true);
  assert.equal(canAccessPaginaSection(owner,'programas',catalog),false);
  assert.equal(canAccessPaginaSection(owner,'sede',catalog),false);
});

test('invalid or incompatible combinations fall back without inventing access',() => {
  const admin = areaTestSession('admin');
  assert.deepEqual(resolvePaginaLocation(admin,'tramites','inicio',catalog),{section:'destacados',scope:{kind:'inicio'}});
  assert.deepEqual(resolvePaginaLocation(admin,'preguntas-frecuentes','todas',catalog),{section:'tramites',scope:{kind:'todas'}});
  assert.deepEqual(resolvePaginaLocation(admin,'destacados','deportes',catalog),{section:'destacados',scope:{kind:'area',slug:'deportes'}});
  assert.equal(paginaHrefForScopeChange(admin,'destacados','deportes',catalog),'/pagina/destacados?area=deportes');
  assert.equal(paginaHrefForScopeChange(owner,'destacados','ninez',catalog),'/');
  assert.equal(paginaHrefForScopeChange(admin,'preguntas-frecuentes','inicio',catalog),'/pagina/destacados?area=inicio');
  assert.equal(resolvePaginaLocation(owner,'destacados','inicio',catalog),null);
  assert.equal(resolvePaginaLocation(communicationSession(),'tramites',undefined,catalog),null);
  assert.equal(paginaHref('sede',{kind:'area',slug:'deportes'}),'/pagina/sede?area=deportes');
  assert.equal(paginaHref('preguntas-frecuentes',parsePaginaScope('deportes',catalog)!),'/pagina/preguntas-frecuentes?area=deportes');
  assert.equal(paginaHref('destacados',parsePaginaScope('todas',catalog)!),'/pagina/destacados?area=todas');
  assert.equal(paginaReturnHref(admin,'tramites','todas',catalog),'/pagina/tramites?area=todas');
  assert.equal(defaultPaginaHref(communicationSession(),catalog),'/');
  assert.equal(canAccessPaginaWeb(communicationSession(),catalog),false);
});

function communicationSession(){
  return areaTestSession('general',[{areaSlug:'deportes',canManageTramites:false}]);
}
