"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type MouseEvent,
} from "react";
import { handleFocusTrap } from "@/lib/focus-trap";
import { useAreaWorkspace } from "@/components/areas/area-workspace-provider";
import { shouldGuardWorkspaceNavigation } from "@/lib/area-workspace";
import { PAGINA_SECTIONS, PAGINA_SECTION_LABEL, paginaEntryHref, type PaginaSection } from "@/lib/pagina-web";
import type { AreaOption } from "@/lib/areas/catalog";
import { LogoutButton } from "@/components/logout-button";
import { useSettingsUi } from "@/components/settings-dialog";
import {
  canAccessDifusion,
  canAccessMessages,
  canAccessAlCalendario,
  canAccessPortfoliosArea,
  canManageUsers,
} from "@/lib/auth/roles";
import { displayNameForAppRole } from "@/lib/auth/permissions-catalog";
import type { SessionPayload } from "@/lib/auth/session";
import { defaultSessionPath } from "@/lib/auth/area-access";
import { catalogNavItem } from "@/lib/areas/nav";
import {
  IconAward,
  IconBuilding,
  IconCalendar,
  IconFileText,
  IconHelp,
  IconHome,
  IconKey,
  IconMail,
  IconMegaphone,
  IconMenu,
  IconMessage,
  IconPanelLeft,
  IconSettings,
  IconStar,
  IconUsers,
  IconX,
} from "@/components/ui/icons";

const STORAGE_KEY = "alministerio-sidebar-collapsed";

type NavIcon = ComponentType<{ className?: string; size?: number }>;

export type DashboardNavItem = {
  /** Clave estable para marcar el ítem activo. */
  id: string;
  href: string;
  label: string;
  Icon: NavIcon;
};

type NavGroup = { title: string | null; items: DashboardNavItem[] };

const PAGINA_ICONS: Record<PaginaSection, NavIcon> = {
  tramites: IconFileText,
  destacados: IconStar,
  "preguntas-frecuentes": IconHelp,
  programas: IconAward,
};

/** Navegación agrupada según los permisos del perfil. No decide permisos: solo muestra lo que ya está habilitado. */
function getNavGroups(session: SessionPayload, areas: readonly AreaOption[], currentArea: string | null): NavGroup[] {
  const groups: NavGroup[] = [{ title: null, items: [{ id: "/", href: "/", label: "Inicio", Icon: IconHome }] }];

  const comunicacion: DashboardNavItem[] = [];
  if (canAccessAlCalendario(session)) comunicacion.push({ id: "/al-calendario", href: "/al-calendario", label: "Calendario", Icon: IconCalendar });
  if (canAccessMessages(session)) comunicacion.push({ id: "/mensajes", href: "/mensajes", label: "Mensajes", Icon: IconMessage });
  if (canAccessDifusion(session)) comunicacion.push({ id: "/difusion", href: "/difusion", label: "Difusión", Icon: IconMegaphone });
  if (canAccessPortfoliosArea(session)) comunicacion.push({ id: "/accounts", href: "/accounts", label: "Cuentas", Icon: IconKey });
  if (comunicacion.length) groups.push({ title: "Comunicación", items: comunicacion });

  const sitio: DashboardNavItem[] = [];
  for (const section of PAGINA_SECTIONS) {
    const href = paginaEntryHref(session, section, areas, currentArea);
    if (href) sitio.push({ id: `pagina:${section}`, href, label: PAGINA_SECTION_LABEL[section], Icon: PAGINA_ICONS[section] });
  }
  const catalog = catalogNavItem(session.roleSlug);
  if (catalog) sitio.push({ id: catalog.href, href: catalog.href, label: catalog.label, Icon: IconBuilding });
  if (sitio.length) groups.push({ title: "Sitio web", items: sitio });

  if (session.roleSlug === "admin" && canManageUsers(session)) {
    groups.push({
      title: "Administración",
      items: [
        { id: "/users", href: "/users", label: "Usuarios", Icon: IconUsers },
        { id: "/avisos", href: "/avisos", label: "Avisos", Icon: IconMail },
      ],
    });
  }
  return groups;
}

/** Lista plana de destinos visibles para la sesión. */
export function getDashboardNavItems(session: SessionPayload, areas: readonly AreaOption[]): DashboardNavItem[] {
  return getNavGroups(session, areas, null).flatMap((group) => group.items);
}

function under(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Qué ítem de navegación corresponde a una ruta. */
export function activeNavId(pathname: string): string {
  const p = (pathname || "/").split("?")[0] || "/";
  if (p === "/") return "/";
  if (under(p, "/pagina")) {
    const section = p.split("/")[2];
    return (PAGINA_SECTIONS as readonly string[]).includes(section) ? `pagina:${section}` : "pagina:tramites";
  }
  if (under(p, "/tramites") || under(p, "/areas")) return "pagina:tramites";
  if (under(p, "/gestiones")) return "pagina:destacados";
  if (under(p, "/acreditacion")) return "pagina:programas";
  if (under(p, "/organizacion") || p === "/sedes") return "/organizacion";
  for (const prefix of ["/al-calendario", "/mensajes", "/difusion", "/accounts", "/users", "/avisos"]) {
    if (under(p, prefix)) return prefix;
  }
  return p;
}

export function isNavActive(pathname: string, href: string): boolean {
  return activeNavId(pathname) === activeNavId(href);
}

/** La URL real llega cuando termina la navegación; hasta entonces se marca el destino tocado. */
function useOptimisticNav() {
  const workspace = useAreaWorkspace();
  const pathname = usePathname() ?? "/";
  const [pendingId, setPendingId] = useState<string | null>(null);
  const currentId = activeNavId(pathname);

  useEffect(() => {
    if (pendingId && pendingId === currentId) setPendingId(null);
  }, [currentId, pendingId]);

  useEffect(() => {
    const onPop = () => setPendingId(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const onNavIntent = useCallback(
    (item: { id: string; href: string }, event?: MouseEvent<HTMLAnchorElement>) => {
      if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
      if (item.id === currentId && !item.id.startsWith("pagina:")) return;
      if (workspace && shouldGuardWorkspaceNavigation(pathname)) {
        event?.preventDefault();
        workspace.requestAreaNavigation(item.href);
        return;
      }
      if (item.id !== currentId) setPendingId(item.id);
    },
    [currentId, pathname, workspace],
  );

  return { activeId: pendingId ?? currentId, onNavIntent };
}

/** Cuentas, Difusión y Calendario usan el prefetch por defecto de Next; el resto no precarga. */
function prefetchTarget(href: string): false | undefined {
  return href === "/accounts" || href === "/difusion" || href === "/al-calendario" ? undefined : false;
}

function readCollapsedPref(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCollapsedPref(next: boolean) {
  const value = next ? "1" : "0";
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* almacenamiento no disponible */
  }
  document.cookie = `${STORAGE_KEY}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

function hasCollapsedCookie(): boolean {
  return document.cookie.split("; ").some((part) => part.startsWith(`${STORAGE_KEY}=`));
}

function initialsOf(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "?";
}

type SidebarProps = {
  session: SessionPayload;
  areas: readonly AreaOption[];
  initialCollapsed?: boolean;
  mobile?: boolean;
  onClose?: () => void;
};

/**
 * Barra lateral. Escritorio: completa, se puede contraer a íconos. Tablet: siempre íconos.
 * Celular: se dibuja dentro del menú que abre `MobileNavigation`.
 */
export function Sidebar({ session, areas, initialCollapsed = false, mobile = false, onClose }: SidebarProps) {
  const { openSettings, profile } = useSettingsUi();
  const { activeId, onNavIntent } = useOptimisticNav();
  const pathname = usePathname() ?? "/";
  const search = useSearchParams();
  const onSitio = activeNavId(pathname).startsWith("pagina:");
  const currentArea = onSitio ? search.get("area") : null;
  const groups = useMemo(() => getNavGroups(session, areas, currentArea), [session, areas, currentArea]);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const rail = !mobile && collapsed;
  const home = defaultSessionPath(session);

  useEffect(() => {
    if (mobile || hasCollapsedCookie()) return;
    const stored = readCollapsedPref();
    if (stored === initialCollapsed) return;
    setCollapsed(stored);
    writeCollapsedPref(stored);
  }, [initialCollapsed, mobile]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((current) => {
      writeCollapsedPref(!current);
      return !current;
    });
  }, []);

  const displayName = profile.displayName || profile.email;

  return (
    <aside
      id={mobile ? "dashboard-sidebar-mobile" : "dashboard-sidebar"}
      data-rail={rail ? "true" : undefined}
      data-mobile={mobile ? "true" : undefined}
      onClickCapture={mobile ? (event) => { if (event.target instanceof Element && event.target.closest("a[href]")) onClose?.(); } : undefined}
      className={`app-sidebar relative z-20 h-full shrink-0 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] ${
        mobile ? "flex !w-full pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)]" : "hidden md:flex"
      }`}
    >
      <div className="flex h-12 shrink-0 items-center gap-1 border-b border-[var(--border-soft)] px-3">
        <Link
          href={home}
          onClick={(event) => onNavIntent({ id: "/", href: home }, event)}
          aria-label="Alministerio, inicio"
          className="nav-full-only flex min-w-0 flex-1 items-center rounded"
        >
          <img src="/logo.svg" alt="Alministerio" width={150} height={20} className="h-5 w-auto max-w-full dark:hidden" decoding="async" />
          <img src="/Logo-dark.svg" alt="Alministerio" width={150} height={20} className="hidden h-5 w-auto max-w-full dark:block" decoding="async" />
        </Link>
        <Link href={home} aria-label="Alministerio, inicio" className="nav-rail-only mx-auto rounded">
          <img src="/isotipo.svg" alt="" width={26} height={26} className="size-[26px] dark:hidden" decoding="async" />
          <img src="/isotipo-dark.svg" alt="" width={26} height={26} className="hidden size-[26px] dark:block" decoding="async" />
        </Link>
        {mobile ? (
          <button type="button" aria-label="Cerrar menú" onClick={onClose} className="btn btn-ghost btn-icon -mr-1.5 shrink-0">
            <IconX size={18} />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-controls="dashboard-sidebar"
            aria-expanded={!rail}
            aria-label="Contraer barra lateral"
            title="Contraer barra lateral"
            className="nav-full-only btn btn-ghost btn-icon btn-sm -mr-1 shrink-0 text-[var(--muted)]"
          >
            <IconPanelLeft />
          </button>
        )}
      </div>

      <nav
        aria-label="Navegación del panel"
        className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden overscroll-contain px-2 py-2 [scrollbar-width:thin]"
      >
        {rail ? (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-controls="dashboard-sidebar"
            aria-expanded={false}
            aria-label="Expandir barra lateral"
            title="Expandir barra lateral"
            className="nav-item mb-1 text-[var(--muted)] max-lg:hidden"
          >
            <IconPanelLeft className="scale-x-[-1]" />
          </button>
        ) : null}
        {groups.map((group) => (
          <div key={group.title ?? "inicio"} className="flex flex-col gap-0.5">
            {group.title ? <p className="nav-group-title">{group.title}</p> : null}
            {group.items.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                prefetch={prefetchTarget(item.href)}
                title={item.label}
                aria-current={activeId === item.id ? "page" : undefined}
                onClick={(event) => onNavIntent(item, event)}
                className="nav-item"
              >
                <item.Icon />
                <span className="nav-label min-w-0 truncate">{item.label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <div className="flex shrink-0 flex-col gap-0.5 border-t border-[var(--border-soft)] px-2 py-2">
        <div className="nav-full-only flex min-w-0 items-center gap-2 px-2 py-1.5">
          <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--muted-bg)] text-[11px] font-semibold text-[var(--muted)]">
            {initialsOf(profile.displayName, profile.email)}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13px] font-medium" title={profile.email}>{displayName}</span>
            <span className="block truncate text-xs text-[var(--muted)]">{displayNameForAppRole(session.roleSlug)}</span>
          </span>
        </div>
        <button type="button" title="Configuración" className="nav-item" onClick={() => { onClose?.(); openSettings(); }}>
          <IconSettings />
          <span className="nav-label">Configuración</span>
        </button>
        <LogoutButton />
      </div>
    </aside>
  );
}

/** Encabezado fijo de celular y menú lateral, con los mismos permisos que la barra de escritorio. */
export function MobileNavigation({ session, areas }: { session: SessionPayload; areas: readonly AreaOption[] }) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const resize = () => { if (media.matches) close(); };
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, [close]);
  useEffect(() => {
    if (!open) return;
    const main = document.getElementById("dashboard-main");
    const wasInert = main?.inert ?? false;
    const trigger = triggerRef.current;
    if (main) main.inert = true;
    panelRef.current?.querySelector<HTMLButtonElement>("[aria-label='Cerrar menú']")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close(); }
      else handleFocusTrap(event, panelRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (main) main.inert = wasInert;
      trigger?.focus();
    };
  }, [open, close]);

  return (
    <>
      <header className="mobile-app-header flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--sidebar)] pl-[var(--page-px)] pr-1.5 md:hidden">
        <Link href={defaultSessionPath(session)} aria-label="Alministerio, inicio" className="flex min-w-0 items-center rounded">
          <img src="/logo.svg" alt="Alministerio" width={150} height={20} className="h-5 w-auto max-w-full dark:hidden" />
          <img src="/Logo-dark.svg" alt="Alministerio" width={150} height={20} className="hidden h-5 w-auto max-w-full dark:block" />
        </Link>
        <button
          ref={triggerRef}
          type="button"
          aria-label="Abrir menú"
          aria-expanded={open}
          aria-controls="mobile-sidebar-menu"
          onClick={() => setOpen(true)}
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-[var(--foreground)]"
        >
          <IconMenu size={22} />
        </button>
      </header>
      {mounted
        ? createPortal(
            <div className={`mobile-sidebar-layer fixed inset-0 z-[80] md:hidden ${open ? "is-open" : ""}`} inert={!open} aria-hidden={!open}>
              <div className="absolute inset-0 bg-[var(--overlay)]" onClick={close} />
              <div
                ref={panelRef}
                id="mobile-sidebar-menu"
                role="dialog"
                aria-modal="true"
                aria-label="Menú de navegación"
                className="mobile-sidebar-panel relative h-dvh w-[min(17.5rem,calc(100vw-3.5rem))] shadow-[var(--shadow-lg)]"
              >
                <Sidebar session={session} areas={areas} mobile onClose={close} />
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
