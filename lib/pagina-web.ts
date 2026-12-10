import {canAccessArea,canManageAreaContent,canViewTramites,type AreaAccessSession} from './auth/area-access';
import {canManageAreaCatalog} from './areas/catalog';
import {canAccessAcreditacion,canAccessGestiones} from './auth/roles';
import type {SessionLike} from './auth/permissions';

export const PAGINA_SECTIONS = ['tramites','destacados','preguntas-frecuentes','programas'] as const;
export type PaginaSection = (typeof PAGINA_SECTIONS)[number];
export type PaginaScope = {kind:'inicio'} | {kind:'todas'} | {kind:'area';slug:string};
export type PaginaSession = AreaAccessSession & SessionLike;
type AreaChoice = { slug: string; name: string };

export const PAGINA_SECTION_LABEL: Record<PaginaSection | 'sede', string> = {
  tramites:'Trámites',
  destacados:'Destacados',
  'preguntas-frecuentes':'Preguntas frecuentes',
  sede:'Sede',
  programas:'Programas',
};

export function parsePaginaSection(raw:unknown):PaginaSection|'sede'|null {
  if (raw === 'sede') return 'sede';
  return PAGINA_SECTIONS.includes(raw as PaginaSection) ? raw as PaginaSection : null;
}

export function parsePaginaScope(raw:unknown, areas: readonly AreaChoice[]):PaginaScope|null {
  if (raw === 'inicio') return {kind:'inicio'};
  if (raw === 'todas') return {kind:'todas'};
  if (typeof raw === 'string' && areas.some((area) => area.slug === raw)) return {kind:'area',slug:raw};
  return null;
}

export function scopeParam(scope:PaginaScope):string {
  return scope.kind === 'area' ? scope.slug : scope.kind;
}

export function paginaHref(section:PaginaSection|'sede',scope:PaginaScope):string {
  return `/pagina/${section}?area=${encodeURIComponent(scopeParam(scope))}`;
}

export function paginaScopeOptions(session:AreaAccessSession, areas: readonly AreaChoice[]):{value:string;label:string}[] {
  if (session.roleSlug === 'admin' || session.roleSlug === 'redes_sistemas') {
    return [
      {value:'inicio',label:'Inicio'},
      ...areas.map((area) => ({value:area.slug,label:area.name})),
      {value:'todas',label:'Todas las áreas'},
    ];
  }
  return areas.filter((area) => canAccessArea(session,area.slug,areas)).map((area) => ({
    value:area.slug,
    label:session.roleSlug === 'area'
      ? `${area.name}${canManageAreaContent(session,area.slug,areas) ? ' · Gestionar contenido' : ' · Solo consulta'}`
      : area.name,
  }));
}

/** Página Web queda solo para Administración hasta nuevo aviso. */
export function paginaWebOpenTo(roleSlug: string): boolean {
  return roleSlug === "admin";
}

export function canAccessPaginaWeb(session:AreaAccessSession|null|undefined, areas: readonly AreaChoice[]):boolean {
  if (!session || !paginaWebOpenTo(session.roleSlug)) return false;
  return paginaScopeOptions(session, areas).length > 0;
}

export function visiblePaginaTabs(session:PaginaSession,scope:PaginaScope, areas: readonly AreaChoice[]):{id:PaginaSection;label:string}[] {
  const tabs:PaginaSection[] = [];
  if (scope.kind === 'inicio') {
    if (canAccessGestiones(session)) tabs.push('destacados');
    return tabs.map((id) => ({id,label:PAGINA_SECTION_LABEL[id]}));
  }
  if (scope.kind === 'todas') {
    if (canViewTramites(session, areas)) tabs.push('tramites');
    if (canAccessGestiones(session)) tabs.push('destacados');
    if (canAccessAcreditacion(session)) tabs.push('programas');
    return tabs.map((id) => ({id,label:PAGINA_SECTION_LABEL[id]}));
  }
  if (!canAccessArea(session,scope.slug,areas)) return [];
  tabs.push('tramites');
  if (canManageAreaContent(session,scope.slug,areas)) {
    tabs.push('destacados','preguntas-frecuentes');
  }
  if (canAccessAcreditacion(session)) tabs.push('programas');
  return tabs.map((id) => ({id,label:PAGINA_SECTION_LABEL[id]}));
}

export function canAccessPaginaSection(session:PaginaSession,section:PaginaSection|'sede', areas: readonly AreaChoice[]):boolean {
  if (section === 'sede') return false;
  return paginaScopeOptions(session, areas).some((option) => {
    const scope = parsePaginaScope(option.value, areas);
    return Boolean(scope && visiblePaginaTabs(session,scope,areas).some((tab) => tab.id === section));
  });
}

export function defaultPaginaScope(session:AreaAccessSession, areas: readonly AreaChoice[]):PaginaScope|null {
  const options = paginaScopeOptions(session, areas);
  if (!options.length) return null;
  if (session.roleSlug === 'admin' || session.roleSlug === 'redes_sistemas') return {kind:'todas'};
  return parsePaginaScope(options[0].value, areas);
}

function pickSection(tabs:PaginaSection[],requested:PaginaSection|'sede'|null):PaginaSection {
  if (requested && requested !== 'sede' && tabs.includes(requested)) return requested;
  if (tabs.includes('tramites')) return 'tramites';
  return tabs[0];
}

export function resolvePaginaLocation(session:PaginaSession,sectionRaw:unknown,areaRaw:unknown, areas: readonly AreaChoice[]):{section:PaginaSection;scope:PaginaScope}|null {
  if (!canAccessPaginaWeb(session, areas)) return null;
  const requested = parsePaginaSection(sectionRaw);
  const parsed = parsePaginaScope(areaRaw, areas);
  const allowed = parsed && paginaScopeOptions(session, areas).some((option) => option.value === scopeParam(parsed)) ? parsed : defaultPaginaScope(session, areas);
  if (!allowed) return null;
  let tabs = visiblePaginaTabs(session,allowed,areas).map((tab) => tab.id);
  let scope = allowed;
  if (!tabs.length) {
    const fallback = defaultPaginaScope(session, areas);
    if (!fallback) return null;
    scope = fallback;
    tabs = visiblePaginaTabs(session,scope,areas).map((tab) => tab.id);
    if (!tabs.length) return null;
  }
  return {section:pickSection(tabs,requested),scope};
}

export function defaultPaginaHref(session:PaginaSession, areas: readonly AreaChoice[]):string {
  const location = resolvePaginaLocation(session,'tramites',scopeParam(defaultPaginaScope(session, areas) ?? {kind:'todas'}), areas);
  return location ? paginaHref(location.section,location.scope) : '/';
}

export function paginaHrefForSection(session:PaginaSession,section:PaginaSection, areas: readonly AreaChoice[], areaRaw?:unknown):string {
  const location = resolvePaginaLocation(session,section,areaRaw ?? scopeParam(defaultPaginaScope(session, areas) ?? {kind:'todas'}), areas);
  return location ? paginaHref(location.section,location.scope) : '/';
}

/**
 * Destino de una sección desde la navegación lateral: conserva el área en la que se está
 * trabajando si la sección existe ahí; si no, usa la primera área donde sí existe.
 */
export function paginaEntryHref(session:PaginaSession,section:PaginaSection, areas: readonly AreaChoice[], currentArea?:string|null):string|null {
  if (!canAccessPaginaWeb(session, areas)) return null;
  const options = paginaScopeOptions(session, areas).map((option) => parsePaginaScope(option.value, areas)).filter((scope): scope is PaginaScope => Boolean(scope));
  const has = (scope:PaginaScope) => visiblePaginaTabs(session,scope,areas).some((tab) => tab.id === section);
  const current = parsePaginaScope(currentArea, areas);
  if (current && options.some((scope) => scopeParam(scope) === scopeParam(current)) && has(current)) return paginaHref(section,current);
  const fallback = defaultPaginaScope(session, areas);
  if (fallback && has(fallback)) return paginaHref(section,fallback);
  const first = options.find(has);
  return first ? paginaHref(section,first) : null;
}

export function paginaHrefForScopeChange(session:PaginaSession,currentSection:PaginaSection,nextScopeValue:string, areas: readonly AreaChoice[]):string {
  return paginaHrefForSection(session,currentSection,areas,nextScopeValue);
}

export function paginaReturnHref(session:PaginaSession,section:PaginaSection,areaRaw:unknown, areas: readonly AreaChoice[], fallbackArea?:string):string {
  const parsed = parsePaginaScope(areaRaw, areas);
  if (parsed && paginaScopeOptions(session, areas).some((option) => option.value === scopeParam(parsed))) {
    return paginaHrefForSection(session,section,areas,areaRaw);
  }
  return paginaHrefForSection(session,section,areas,fallbackArea);
}

export function paginaGestionDestinations(session:PaginaSession, areas: readonly AreaChoice[]):{value:string;label:string}[] {
  const choices = areas.filter((area) => canManageAreaContent(session,area.slug,areas)).map((area) => ({value:area.slug,label:area.name}));
  return canAccessGestiones(session) ? [{value:'',label:'Inicio'},...choices] : choices;
}

/** Managers land in Organización. Everyone else leaves Sede for trámites or the Página Web start. */
export function sedeExitHref(
  session: AreaAccessSession,
  slug: string | undefined,
  records: readonly { id: string; slug: string; name: string }[],
): string {
  if (canManageAreaCatalog(session.roleSlug)) {
    const match = slug ? records.find((area) => area.slug === slug) : undefined;
    return match ? `/organizacion/${match.id}` : '/organizacion';
  }
  const areas = records.map(({ slug: areaSlug, name }) => ({ slug: areaSlug, name }));
  if (slug && canAccessArea(session, slug, areas)) return paginaHref('tramites', { kind: 'area', slug });
  return defaultPaginaHref(session as PaginaSession, areas);
}

export function isPaginaWebPath(pathname:string):boolean {
  const path = pathname.split('?')[0] || '/';
  return path === '/pagina' || path.startsWith('/pagina/') || path === '/tramites' || path.startsWith('/tramites/')
    || path === '/gestiones' || path.startsWith('/gestiones/') || path === '/acreditacion' || path.startsWith('/acreditacion/')
    || path === '/areas' || path.startsWith('/areas/') || path === '/sedes';
}
