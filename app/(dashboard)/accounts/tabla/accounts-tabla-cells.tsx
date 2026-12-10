"use client";

import { useEffect, useId, useRef, useState } from "react";
import { SocialPlatformLogo } from "@/app/(dashboard)/accounts/social-platform-logos";
import { IconCopy, IconEdit, IconEye, IconEyeOff, IconSettings } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import {
  passwordVaultKey,
  type ClientSocialNetwork,
} from "@/lib/social-account-doc/client-doc";
import type { SocialNetwork } from "@/lib/social-account-doc/schema";
import { TABLA_COLUMN_OPTIONS, type TablaTableId } from "./accounts-tabla-prefs";

export const PLATFORM_LABEL: Record<SocialNetwork["platform"], string> = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  X: "X",
  TIKTOK: "TikTok",
};

export const PLATFORM_ORDER = ["INSTAGRAM", "FACEBOOK", "X", "TIKTOK"] as const;

/** Punto de color por área (cuenta). El texto de la fila usa siempre los tokens. */
const AREA_DOT = [
  "bg-sky-500",
  "bg-violet-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-orange-500",
  "bg-rose-500",
  "bg-cyan-500",
  "bg-fuchsia-500",
  "bg-lime-500",
  "bg-indigo-500",
] as const;

export function Dash() {
  return <span className="text-[var(--muted)]">—</span>;
}

export function AreaName({ name, colorIndex }: { name: string; colorIndex: number }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[var(--foreground)]">
      <span
        aria-hidden
        className={`size-2 shrink-0 rounded-full ${AREA_DOT[colorIndex % AREA_DOT.length]}`}
      />
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
}

export function PlatformName({ platform }: { platform: SocialNetwork["platform"] }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <SocialPlatformLogo platform={platform} className="size-5 shrink-0" />
      {PLATFORM_LABEL[platform] ?? platform}
    </span>
  );
}

export function PlatformLogos({ platforms }: { platforms: SocialNetwork["platform"][] }) {
  const present = new Set(platforms);
  const active = PLATFORM_ORDER.filter((p) => present.has(p));
  if (active.length === 0) return <Dash />;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 align-middle">
      {active.map((p) => (
        <span key={p} title={PLATFORM_LABEL[p]} className="inline-flex">
          <SocialPlatformLogo platform={p} className="size-5" />
          <span className="sr-only">{PLATFORM_LABEL[p]}</span>
        </span>
      ))}
    </span>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const toast = useToast();
  if (!text) return null;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="btn btn-ghost btn-icon btn-sm shrink-0 text-[var(--muted)]"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast.success("Copiado");
        } catch {
          toast.error("No se pudo copiar. Probá de nuevo.");
        }
      }}
    >
      <IconCopy size={14} />
    </button>
  );
}

/** Contraseñas pedidas al servidor (la tabla nunca las trae). */
export type PasswordVault = {
  /** Valores ya pedidos, por `passwordVaultKey(cuenta, referencia)`. */
  revealed: Record<string, string>;
  reveal: (
    items: { accountId: string; passwordRef: string }[],
    reason: "ver" | "copiar",
  ) => Promise<Record<string, string> | null>;
};

/** Copia un valor que todavía hay que pedir, sin perder el gesto del usuario (Safari). */
async function copyDeferred(load: () => Promise<string | null>): Promise<boolean> {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    const pending = load();
    try {
      const blob = pending.then((value) => {
        if (value === null) throw new Error("sin valor");
        return new Blob([value], { type: "text/plain" });
      });
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      return true;
    } catch {
      const value = await pending.catch(() => null);
      if (value === null) return false;
      await navigator.clipboard.writeText(value);
      return true;
    }
  }
  const value = await load();
  if (value === null) return false;
  await navigator.clipboard.writeText(value);
  return true;
}

/**
 * Contraseña con ver/ocultar y copiar por celda; el valor se pide al servidor al usarlo.
 * El interruptor global manda hasta que se toca la celda.
 */
export function PasswordCell({
  accountId,
  network,
  showAll,
  vault,
}: {
  accountId: string;
  network: ClientSocialNetwork;
  showAll: boolean;
  vault: PasswordVault;
}) {
  const toast = useToast();
  const [local, setLocal] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setLocal(null);
  }, [showAll]);
  const ref = network.passwordRef;
  if (!network.newPassword && !ref) return <Dash />;
  const value = network.newPassword ?? (ref ? vault.revealed[passwordVaultKey(accountId, ref)] : undefined);
  const reveal = local ?? showAll;

  const load = async (reason: "ver" | "copiar"): Promise<string | null> => {
    if (value !== undefined) return value;
    if (!ref) return null;
    setLoading(true);
    try {
      const got = await vault.reveal([{ accountId, passwordRef: ref }], reason);
      return got?.[passwordVaultKey(accountId, ref)] ?? null;
    } finally {
      setLoading(false);
    }
  };

  const shown = reveal && value !== undefined ? value : reveal && loading ? "…" : "••••••••";
  return (
    <span className="inline-flex max-w-full items-center gap-0.5 align-middle">
      <span className="mr-1 min-w-0 break-all font-mono text-[13px]">{shown}</span>
      <button
        type="button"
        aria-label={reveal ? "Ocultar contraseña" : "Ver contraseña"}
        title={reveal ? "Ocultar" : "Ver"}
        aria-pressed={reveal}
        disabled={loading}
        className="btn btn-ghost btn-icon btn-sm shrink-0 text-[var(--muted)]"
        onClick={() => {
          if (reveal) {
            setLocal(false);
            return;
          }
          setLocal(true);
          if (value === undefined) void load("ver");
        }}
      >
        {reveal ? <IconEyeOff size={14} /> : <IconEye size={14} />}
      </button>
      <button
        type="button"
        aria-label="Copiar contraseña"
        title="Copiar contraseña"
        className="btn btn-ghost btn-icon btn-sm shrink-0 text-[var(--muted)]"
        onClick={async () => {
          try {
            if (await copyDeferred(() => load("copiar"))) toast.success("Copiado");
          } catch {
            toast.error("No se pudo copiar. Probá de nuevo.");
          }
        }}
      >
        <IconCopy size={14} />
      </button>
    </span>
  );
}

export function RowEditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="btn btn-ghost btn-sm">
      <IconEdit size={14} />
      Editar
    </button>
  );
}

/** Columnas visibles de la tabla activa. Disponible para todos; se guarda por usuario. */
export function ColumnsMenu({
  tableId,
  isVisible,
  setVisible,
}: {
  tableId: TablaTableId;
  isVisible: (t: TablaTableId, id: string) => boolean;
  setVisible: (t: TablaTableId, id: string, v: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const cols = TABLA_COLUMN_OPTIONS[tableId];

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className="btn btn-secondary"
      >
        <IconSettings size={16} />
        Columnas
      </button>
      {open ? (
        <div
          id={id}
          role="group"
          aria-label="Columnas visibles"
          className="menu absolute right-0 top-full z-30 mt-1 w-60 max-w-[calc(100vw-2rem)]"
        >
          <p className="px-2 pb-1 pt-1.5 text-xs text-[var(--muted)]">Columnas visibles</p>
          {cols.map((c) => (
            <label
              key={c.id}
              className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${
                c.required ? "text-[var(--muted)]" : "cursor-pointer hover:bg-[var(--muted-bg)]"
              }`}
            >
              <input
                type="checkbox"
                checked={isVisible(tableId, c.id)}
                disabled={c.required}
                onChange={(e) => setVisible(tableId, c.id, e.target.checked)}
                className="size-4 accent-[var(--accent)]"
              />
              <span className="min-w-0 flex-1">{c.label}</span>
              {c.required ? <span className="text-xs">Fija</span> : null}
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}
