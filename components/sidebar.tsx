"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { handleFocusTrap } from "@/lib/focus-trap";
import { btnGhost } from "@/lib/ui/styles";
import {useAreaWorkspace} from "@/components/areas/area-workspace-provider";
import {shouldGuardWorkspaceNavigation} from "@/lib/area-workspace";
import {canAccessPaginaWeb, defaultPaginaHref, isPaginaWebPath} from "@/lib/pagina-web";
import type {AreaOption} from "@/lib/areas/catalog";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { LogoutButton } from "@/components/logout-button";
import { UserMenuButton, useSettingsUi } from "@/components/settings-dialog";
import {
  canAccessDifusion,
  canAccessMessages,
  canAccessAlCalendario,
  canAccessPortfoliosArea,
  canManageUsers,
} from "@/lib/auth/roles";
import type { SessionPayload } from "@/lib/auth/session";
import { defaultSessionPath } from "@/lib/auth/area-access";
import { catalogNavItem, insertCatalogNav } from "@/lib/areas/nav";

const STORAGE_KEY = "alministerio-sidebar-collapsed";
const WIDTH_STORAGE_KEY = "alministerio-sidebar-width";
const MIN_SIDEBAR_WIDTH = 192;
const MAX_SIDEBAR_WIDTH = 420;
/** Mismo margen izquierdo y derecho respecto al borde del aside */
const SIDEBAR_GUTTER_X = "px-3 sm:px-3.5";

function IconHome({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

function IconDifusion({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m3 11 18-5v12L3 13v-2z" />
      <path d="M11 13v8l7-4" />
    </svg>
  );
}

function IconMessages({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-2 2v-9.5a7.5 7.5 0 0 1 7.5-7.5h2A7.5 7.5 0 0 1 20 11.5Z" />
      <path d="M7 10h9M7 14h6" />
    </svg>
  );
}

function IconShare({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" />
      <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
    </svg>
  );
}

function IconShield({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function IconPanelLeft({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </svg>
  );
}

function IconCalendarMonth({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
    </svg>
  );
}

function IconAreas({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function IconMinisterio({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 21h18" />
      <path d="M5 21V8l7-4 7 4v13" />
      <path d="M9 21v-6h6v6" />
      <path d="M9 10h.01" />
      <path d="M15 10h.01" />
      <path d="M9 14h.01" />
      <path d="M15 14h.01" />
    </svg>
  );
}

export type DashboardNavItem = {
  href: string;
  label: string;
  Icon: ComponentType<{ className?: string }>;
};

/** Navegación principal según los permisos del perfil. */
function getMainNavItems(session: SessionPayload): DashboardNavItem[] {
  const items: DashboardNavItem[] = [
    { href: "/", label: "Inicio", Icon: IconHome },
  ];
  if (canAccessAlCalendario(session)) items.push({ href: "/al-calendario", label: "Calendario", Icon: IconCalendarMonth });
  if (canAccessPortfoliosArea(session)) {
    items.push({ href: "/accounts", label: "Cuentas", Icon: IconShare });
  }
  if (canAccessMessages(session)) {
    items.push({ href: "/mensajes", label: "Mensajes", Icon: IconMessages });
  }
  if (canAccessDifusion(session)) {
    items.push({ href: "/difusion", label: "Difusión", Icon: IconDifusion });
  }
  const catalog = catalogNavItem(session.roleSlug);
  return insertCatalogNav(
    items,
    catalog ? { href: catalog.href, label: catalog.label, Icon: IconAreas } : null,
  );
}

function getPaginaNavItem(session: SessionPayload, areas: readonly AreaOption[]): DashboardNavItem | null {
  if (!canAccessPaginaWeb(session, areas)) return null;
  return { href: defaultPaginaHref(session, areas), label: "Página Web", Icon: IconMinisterio };
}

/** Administración: solo rol administrador. */
function getAdminNavItems(session: SessionPayload): DashboardNavItem[] {
  if (session.roleSlug !== "admin") return [];
  const items: DashboardNavItem[] = [];
  if (canManageUsers(session)) {
    items.push({ href: "/users", label: "Usuarios", Icon: IconShield });
    items.push({ href: "/avisos", label: "Avisos", Icon: IconDifusion });
  }
  return items;
}

/** Lista plana (principal + Página Web + administración). */
export function getDashboardNavItems(session: SessionPayload, areas: readonly AreaOption[]): DashboardNavItem[] {
  const pagina = getPaginaNavItem(session, areas);
  return [...getMainNavItems(session), ...(pagina ? [pagina] : []), ...getAdminNavItems(session)];
}

export function isNavActive(pathname: string, href: string): boolean {
  const p = pathname || "/";
  if (href === "/") return p === "/" || p === "";
  if (href === "/accounts") {
    return p === "/accounts" || p.startsWith("/accounts/");
  }
  if (href === "/difusion") {
    return p === "/difusion" || p.startsWith("/difusion/");
  }
  if (href === "/al-calendario") {
    return p === "/al-calendario" || p.startsWith("/al-calendario/");
  }
  if (href.startsWith("/pagina")) {
    return isPaginaWebPath(p);
  }
  if (href === "/organizacion") {
    return p === "/organizacion" || p.startsWith("/organizacion/");
  }
  return p === href || p.startsWith(`${href}/`);
}

/** La URL real llega cuando termina la navegación; hasta entonces usamos el destino tocado. */
function useOptimisticNavPath() {
  const workspace=useAreaWorkspace();
  const pathname = usePathname() ?? "/";
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (pendingHref && isNavActive(pathname, pendingHref)) {
      setPendingHref(null);
    }
  }, [pathname, pendingHref]);

  useEffect(() => {
    const onPop = () => setPendingHref(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const onNavIntent = useCallback(
    (href: string, event?: MouseEvent<HTMLAnchorElement>) => {
      if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
        return;
      }
      if (isNavActive(pathname, href)) return;
      if(workspace&&shouldGuardWorkspaceNavigation(pathname)){
        event?.preventDefault();workspace.requestAreaNavigation(href);return;
      }
      setPendingHref(href);
    },
    [pathname,workspace],
  );

  const displayPath = pendingHref ?? pathname;
  return { displayPath, onNavIntent };
}

type SidebarProps = {
  session: SessionPayload;
  areas: readonly AreaOption[];
  initialCollapsed?: boolean;
  initialWidth?: number;
  mobile?: boolean;
  onClose?: () => void;
};

function NavSectionTitle({ children, collapsed }: { children: ReactNode; collapsed: boolean }) {
  if (collapsed) {
    return <span className="sr-only">{children}</span>;
  }
  return (
    <p className="mb-2 mt-5 flex items-center gap-2 px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)] first:mt-1">
      {children}
    </p>
  );
}

/** Prefetch de RSC para destinos pesados. */
function prefetchMainNavTarget(href: string): boolean {
  return href === "/accounts" || href === "/difusion" || href === "/al-calendario";
}

const navItemBase =
  "group relative z-[1] flex min-h-11 items-center rounded-xl text-sm outline-none transition-[background-color,color,box-shadow,filter] duration-200 [transition-timing-function:var(--ease-out)]";

function NavLiquidGlass({
  navRef,
  activeKey,
}: {
  navRef: RefObject<HTMLElement | null>;
  activeKey: string;
}) {
  const glassRef = useRef<HTMLSpanElement>(null);
  const readyRef = useRef(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const glass = glassRef.current;
    if (!nav || !glass) return;

    const apply = () => {
      let targetRect: DOMRect | null = null;
      for (const el of nav.querySelectorAll<HTMLElement>("[data-nav-glass-target='true']")) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          targetRect = rect;
        }
      }
      if (!targetRect) {
        glass.style.opacity = "0";
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const x = targetRect.left - navRect.left + nav.scrollLeft;
      const y = targetRect.top - navRect.top + nav.scrollTop;
      glass.style.width = `${targetRect.width}px`;
      glass.style.height = `${targetRect.height}px`;
      glass.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      glass.style.opacity = "1";
      if (!readyRef.current) {
        readyRef.current = true;
        requestAnimationFrame(() => {
          glass.classList.add("is-ready");
        });
      }
    };

    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(nav);
    const mo = new MutationObserver(apply);
    mo.observe(nav, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-nav-glass-target", "aria-expanded"],
    });
    nav.addEventListener("scroll", apply, { passive: true });
    window.addEventListener("resize", apply);
    return () => {
      ro.disconnect();
      mo.disconnect();
      nav.removeEventListener("scroll", apply);
      window.removeEventListener("resize", apply);
    };
  }, [activeKey, navRef]);

  return <span ref={glassRef} className="nav-liquid-glass" aria-hidden />;
}

function NavItem({
  href,
  label,
  Icon,
  collapsed,
  active,
  onNavIntent,
  nested = false,
  glass = "track",
}: {
  href: string;
  label: string;
  Icon: ComponentType<{ className?: string }>;
  collapsed: boolean;
  active: boolean;
  onNavIntent: (href: string, event?: MouseEvent<HTMLAnchorElement>) => void;
  nested?: boolean;
  glass?: "track" | "fill";
}) {
  return (
    <Link
      href={href}
      prefetch={prefetchMainNavTarget(href)}
      title={label}
      aria-current={active ? "page" : undefined}
      data-nav-glass-target={active && glass === "track" ? "true" : undefined}
      onClick={(event) => onNavIntent(href, event)}
      className={`${navItemBase} ${
        collapsed ? "w-full justify-center px-2" : `w-full gap-3 ${nested ? "px-2" : "px-2.5"}`
      } ${
        active
          ? `font-semibold text-[var(--foreground)] ${glass === "fill" ? "nav-liquid-glass-fill" : ""}`
          : "text-[var(--foreground)] hover:bg-[var(--muted-bg)]"
      }`}
    >
      <Icon
        className={`size-[1.15rem] shrink-0 transition-transform duration-200 [transition-timing-function:var(--ease-out)] ${
          active ? "opacity-100" : "opacity-80 group-hover:opacity-100"
        }`}
      />
      <span className={collapsed ? "sr-only" : "min-w-0 truncate"}>{label}</span>
    </Link>
  );
}

/** Barra móvil en el flujo y menú lateral con los mismos permisos que desktop. */
export function MobileNavigation({ session, areas }: { session: SessionPayload; areas: readonly AreaOption[] }) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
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

  return <>
    <header className="mobile-app-header flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--sidebar)] px-[var(--page-px)] pb-3 pt-[max(0.75rem,env(safe-area-inset-top,0px))] lg:hidden">
      <Link href={defaultSessionPath(session)} aria-label="Alministerio, inicio" className="min-w-0">
        <img src="/logo.svg" alt="Alministerio" width={168} height={28} className="h-7 w-auto max-w-full dark:hidden" />
        <img src="/Logo-dark.svg" alt="Alministerio" width={168} height={28} className="hidden h-7 w-auto max-w-full dark:block" />
      </Link>
      <button ref={triggerRef} type="button" aria-label="Abrir menú" aria-expanded={open} aria-controls="mobile-sidebar-menu" onClick={() => setOpen(true)} className={`${btnGhost} size-11 shrink-0 px-0`}>
        <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>
    </header>
    {mounted ? createPortal(<div className={`mobile-sidebar-layer fixed inset-0 z-[80] lg:hidden ${open ? "is-open" : ""}`} inert={!open} aria-hidden={!open}>
      <div className="absolute inset-0 bg-[var(--overlay)]" onClick={close} />
      <div ref={panelRef} id="mobile-sidebar-menu" role="dialog" aria-modal="true" aria-label="Menú de navegación" className="mobile-sidebar-panel relative h-dvh w-[min(20rem,calc(100vw-3rem))] shadow-xl">
        <Sidebar session={session} areas={areas} mobile onClose={close} />
      </div>
    </div>, document.body) : null}
  </>;
}

function readSidebarCollapsedPref(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSidebarCollapsedPref(next: boolean) {
  const value = next ? "1" : "0";
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* ignore */
  }
  document.cookie = `${STORAGE_KEY}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

function hasSidebarCollapsedCookie(): boolean {
  return document.cookie.split("; ").some((part) => part.startsWith(`${STORAGE_KEY}=`));
}

export function Sidebar({ session, areas, initialCollapsed = false, initialWidth = MIN_SIDEBAR_WIDTH, mobile = false, onClose }: SidebarProps) {
  const { openSettings } = useSettingsUi();
  const { displayPath, onNavIntent } = useOptimisticNavPath();
  const navRef = useRef<HTMLElement>(null);
  const mainNav = useMemo(() => getMainNavItems(session), [session]);
  const paginaItem = useMemo(() => getPaginaNavItem(session, areas), [session, areas]);
  const admin = useMemo(() => getAdminNavItems(session), [session]);
  const showAdminSection = admin.length > 0;
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const iconOnly = !mobile && collapsed;
  const [width, setWidth] = useState(Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, initialWidth)));
  const [maxWidth, setMaxWidth] = useState(MAX_SIDEBAR_WIDTH);
  const [resizing, setResizing] = useState(false);
  const widthRef = useRef(width);
  const dragRef = useRef<{ x: number; width: number; pointerId: number } | null>(null);

  const updateWidth = useCallback((value: number, persist = false) => {
    const next = Math.round(Math.max(MIN_SIDEBAR_WIDTH, Math.min(maxWidth, value)));
    widthRef.current = next;
    setWidth(next);
    if (persist) {
      try { localStorage.setItem(WIDTH_STORAGE_KEY, String(next)); } catch { /* unavailable storage */ }
      document.cookie = `${WIDTH_STORAGE_KEY}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    }
  }, [maxWidth]);

  useEffect(() => {
    if (mobile) return;
    try {
      const saved = Number(localStorage.getItem(WIDTH_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= MIN_SIDEBAR_WIDTH) updateWidth(saved);
    } catch { /* unavailable storage */ }
  }, [mobile, updateWidth]);

  useEffect(() => {
    if (mobile) return;
    const resize = () => setMaxWidth(Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, window.innerWidth - 640)));
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [mobile]);

  useEffect(() => {
    if (!resizing) return;
    const { cursor, userSelect } = document.body.style;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    return () => { document.body.style.cursor = cursor; document.body.style.userSelect = userSelect; };
  }, [resizing]);

  const finishResize = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setResizing(false);
    updateWidth(widthRef.current, true);
  };

  useEffect(() => {
    if (hasSidebarCollapsedCookie()) return;
    const fromStorage = readSidebarCollapsedPref();
    if (fromStorage === initialCollapsed) return;
    setCollapsed(fromStorage);
    writeSidebarCollapsedPref(fromStorage);
  }, [initialCollapsed]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      writeSidebarCollapsedPref(next);
      return next;
    });
  }, []);

  return (
    <aside
      id={mobile ? "dashboard-sidebar-mobile" : "dashboard-sidebar"}
      style={mobile ? undefined : { width: iconOnly ? 76 : Math.min(width, maxWidth) }}
      onClickCapture={mobile ? (event) => { if (event.target instanceof Element && event.target.closest("a[href]")) onClose?.(); } : undefined}
      className={`relative z-20 h-full shrink-0 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] ${resizing ? "" : "transition-[width] duration-200 motion-reduce:transition-none [transition-timing-function:var(--ease-out)]"} ${mobile ? "flex w-full pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]" : "hidden lg:flex"}`}
    >
        {!mobile && !iconOnly && <div role="separator" aria-label="Ancho de la barra lateral" aria-orientation="vertical" aria-controls="dashboard-sidebar" aria-valuemin={MIN_SIDEBAR_WIDTH} aria-valuemax={maxWidth} aria-valuenow={Math.min(width, maxWidth)} tabIndex={0}
          className="absolute inset-y-0 -right-1 z-30 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:bg-[var(--accent)] after:opacity-0 hover:after:opacity-60 focus-visible:after:opacity-100"
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.currentTarget.focus();
            event.currentTarget.setPointerCapture(event.pointerId);
            dragRef.current = { x: event.clientX, width: Math.min(width, maxWidth), pointerId: event.pointerId };
            setResizing(true);
          }}
          onPointerMove={(event) => { const drag = dragRef.current; if (drag && drag.pointerId === event.pointerId) updateWidth(drag.width + event.clientX - drag.x); }}
          onPointerUp={finishResize} onPointerCancel={finishResize} onLostPointerCapture={finishResize}
          onKeyDown={(event) => {
            const next = event.key === "ArrowRight" ? width + 16 : event.key === "ArrowLeft" ? width - 16 : event.key === "Home" ? MIN_SIDEBAR_WIDTH : event.key === "End" ? maxWidth : null;
            if (next !== null) { event.preventDefault(); updateWidth(next, true); }
          }} />}
        <div
          className={`flex h-[4.5rem] shrink-0 items-center ${
            iconOnly ? "justify-center" : "justify-start"
          } ${SIDEBAR_GUTTER_X}`}
        >
          <div className="group/logo relative">
            <Link
              href={defaultSessionPath(session)}
              onClick={(event) => onNavIntent(defaultSessionPath(session), event)}
              className="block rounded-md outline-none"
              aria-label="Alministerio, inicio"
            >
              <img
                src="/logo.svg"
                alt="Alministerio"
                width={224}
                height={30}
                className={iconOnly ? "hidden" : "h-8 w-auto max-w-full dark:hidden"}
                decoding="async"
              />
              <img
                src="/Logo-dark.svg"
                alt="Alministerio"
                width={224}
                height={30}
                className={iconOnly ? "hidden" : "hidden h-8 w-auto max-w-full dark:block"}
                decoding="async"
              />
              <img
                src="/isotipo.svg"
                alt=""
                width={32}
                height={32}
                className={iconOnly ? "size-8 dark:hidden" : "hidden"}
                decoding="async"
              />
              <img
                src="/isotipo-dark.svg"
                alt=""
                width={32}
                height={32}
                className={iconOnly ? "hidden size-8 dark:block" : "hidden"}
                decoding="async"
              />
            </Link>
            {!mobile && <button
              type="button"
              onClick={toggleCollapsed}
              aria-controls="dashboard-sidebar"
              aria-expanded={!iconOnly}
              aria-label={iconOnly ? "Expandir barra lateral" : "Contraer barra lateral"}
              className="absolute inset-0 z-10 flex items-center justify-center rounded-md bg-[var(--sidebar)]/90 text-[var(--foreground)] opacity-0 pointer-events-none transition-opacity duration-150 group-hover/logo:pointer-events-auto group-hover/logo:opacity-100 group-focus-within/logo:pointer-events-auto group-focus-within/logo:opacity-100"
            >
              <IconPanelLeft className={`size-5 ${iconOnly ? "scale-x-[-1]" : ""}`} />
            </button>}
          </div>
          {mobile ? <button type="button" aria-label="Cerrar menú" onClick={onClose} className={`${btnGhost} ml-auto size-11 shrink-0 px-0`}><svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="m6 6 12 12M18 6 6 18" /></svg></button> : null}
        </div>

        <nav
          ref={navRef}
          className={`relative flex min-h-0 w-full flex-1 flex-col items-stretch gap-1 overflow-x-hidden overflow-y-auto overscroll-contain pb-4 pt-2 lg:[scrollbar-width:thin] ${SIDEBAR_GUTTER_X}`}
          aria-label="Navegación del panel"
        >
          <NavLiquidGlass navRef={navRef} activeKey={`${displayPath}:${iconOnly}`} />
          {mainNav.map((item) => (
            <NavItem
              key={item.href}
              href={item.href}
              label={item.label}
              Icon={item.Icon}
              collapsed={iconOnly}
              active={isNavActive(displayPath, item.href)}
              onNavIntent={onNavIntent}
            />
          ))}

          {paginaItem ? <NavItem href={paginaItem.href} label={paginaItem.label} Icon={paginaItem.Icon} collapsed={iconOnly} active={isNavActive(displayPath, paginaItem.href)} onNavIntent={onNavIntent} /> : null}

          {showAdminSection ? (
            <>
              <NavSectionTitle collapsed={iconOnly}>{session.roleSlug === "admin" ? "Administración" : "Gestión del sitio"}</NavSectionTitle>
              {admin
                .filter((item) => item.href === "/users")
                .map((item) => (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    Icon={item.Icon}
                    collapsed={iconOnly}
                    active={isNavActive(displayPath, item.href)}
                    onNavIntent={onNavIntent}
                  />
                ))}
              {admin
                .filter((item) => item.href !== "/users")
                .map((item) => (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    Icon={item.Icon}
                    collapsed={iconOnly}
                    active={isNavActive(displayPath, item.href)}
                    onNavIntent={onNavIntent}
                  />
                ))}
            </>
          ) : null}
        </nav>

        <div
          className={`flex shrink-0 flex-col gap-2 border-t border-[var(--border)] py-4 ${SIDEBAR_GUTTER_X}`}
        >
          {mobile ? <div className="flex items-center justify-between gap-2"><LogoutButton /><button type="button" className={btnGhost} onClick={() => { onClose?.(); openSettings(); }}>Configuración</button></div> : iconOnly ? (
            <div className="flex w-full flex-col items-center gap-2">
              <LogoutButton compact formClassName="flex w-full justify-center" />
              <UserMenuButton />
            </div>
          ) : (
            <div className="grid w-full grid-cols-[1fr_auto] items-center gap-2">
              <LogoutButton formClassName="min-w-0 w-full" />
              <UserMenuButton />
            </div>
          )}
        </div>
      </aside>
  );
}
