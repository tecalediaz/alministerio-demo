"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { SettingsPanel } from "@/components/settings-forms";
import { handleFocusTrap } from "@/lib/focus-trap";
import { userInitials } from "@/lib/display-name";
import { btnGhost } from "@/lib/ui/styles";

export type SettingsProfile = {
  email: string;
  displayName: string;
  phoneDisplay: string;
};

type SettingsUiValue = {
  profile: SettingsProfile;
  openSettings: () => void;
};

const SettingsUiContext = createContext<SettingsUiValue | null>(null);

export function useSettingsUi(): SettingsUiValue {
  const ctx = useContext(SettingsUiContext);
  if (!ctx) {
    throw new Error("useSettingsUi debe usarse dentro de SettingsUiProvider");
  }
  return ctx;
}

function IconSettings({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconClose({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function SettingsDialog({
  open,
  onClose,
  profile,
}: {
  open: boolean;
  onClose: () => void;
  profile: SettingsProfile;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = "settings-dialog-title";

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      panelRef.current
        ?.querySelector<HTMLButtonElement>("button:not([disabled])")
        ?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      handleFocusTrap(e, panelRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--overlay)] p-4"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-[1] flex max-h-[calc(100dvh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-lg)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <h2
            id={titleId}
            className="text-pretty text-xl font-bold tracking-tight text-[var(--foreground)]"
          >
            Configuración
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className={`${btnGhost} size-10 shrink-0 px-0`}
          >
            <IconClose className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <SettingsPanel
            email={profile.email}
            displayName={profile.displayName}
            phoneDisplay={profile.phoneDisplay}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function SettingsUiProvider({
  profile,
  children,
}: {
  profile: SettingsProfile;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("settings") !== "1") return;
    setOpen(true);
    params.delete("settings");
    const search = params.toString();
    const url = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", url);
  }, []);

  const openSettings = useCallback(() => setOpen(true), []);
  const onClose = useCallback(() => setOpen(false), []);

  return (
    <SettingsUiContext.Provider value={{ profile, openSettings }}>
      {children}
      <SettingsDialog open={open} onClose={onClose} profile={profile} />
    </SettingsUiContext.Provider>
  );
}

function UserMenuPopover({
  id,
  email,
  onOpenSettings,
  onClose,
  style,
}: {
  id: string;
  email: string;
  onOpenSettings: () => void;
  onClose: () => void;
  style: { top: number; left: number; width: number };
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      menuRef.current
        ?.querySelector<HTMLButtonElement>("button")
        ?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  return createPortal(
    <div
      id={id}
      ref={menuRef}
      role="menu"
      aria-label="Cuenta"
      style={{
        position: "fixed",
        top: style.top,
        left: style.left,
        width: style.width,
        transform: "translateY(-100%)",
        zIndex: 80,
      }}
      className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 shadow-[var(--shadow-md)]"
      data-user-menu=""
    >
      <p className="truncate px-3 py-2 font-mono text-[11px] text-[var(--muted)]" title={email}>
        {email}
      </p>
      <button
        type="button"
        role="menuitem"
        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--foreground)] outline-none hover:bg-[var(--muted-bg)]"
        onClick={() => {
          onClose();
          onOpenSettings();
        }}
      >
        <IconSettings className="size-4 shrink-0 opacity-80" />
        Configuración
      </button>
    </div>,
    document.body,
  );
}

export function UserMenuButton({
  className = "",
}: {
  className?: string;
}) {
  const { profile, openSettings } = useSettingsUi();
  const [menuOpen, setMenuOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const [pos, setPos] = useState({ top: 0, left: 0, width: 240 });
  const initials = userInitials(profile.displayName, profile.email);

  const updatePos = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const width = 240;
    const gap = 8;
    let left = r.right - width;
    if (left < 8) left = 8;
    if (left + width > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - width - 8);
    }
    setPos({ top: r.top - gap, left, width });
  }, []);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => {
    if (!menuOpen) return;
    updatePos();
    const onReposition = () => updatePos();
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (btnRef.current?.contains(target)) return;
      const menu = document.querySelector("[data-user-menu]");
      if (menu?.contains(target)) return;
      closeMenu();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu();
        btnRef.current?.focus();
      }
    };
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, updatePos, closeMenu]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label="Cuenta"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? menuId : undefined}
        title={profile.displayName || profile.email}
        onClick={() => {
          if (menuOpen) {
            closeMenu();
            return;
          }
          updatePos();
          setMenuOpen(true);
        }}
        className={`flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--muted-bg)] text-xs font-semibold tracking-wide text-[var(--foreground)] outline-none transition-colors duration-200 hover:bg-[var(--muted-bg)]/80 ${className}`.trim()}
      >
        {initials}
      </button>
      {menuOpen ? (
        <UserMenuPopover
          id={menuId}
          email={profile.email}
          onOpenSettings={openSettings}
          onClose={closeMenu}
          style={pos}
        />
      ) : null}
    </>
  );
}
