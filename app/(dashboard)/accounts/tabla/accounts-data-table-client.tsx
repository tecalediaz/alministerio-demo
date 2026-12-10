"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  startTransition,
  type ReactNode,
} from "react";
import type {
  SocialAccountContact,
  SocialNetwork,
  StructuredSocialAccountDoc,
} from "@/lib/social-account-doc/schema";
import {
  AccountsTablaModals,
  type TablaEditTarget,
  type TablaPersistPayload,
} from "./accounts-tabla-edit-modals";
import type { PrefsState } from "@/lib/accounts-tabla-column-prefs";
import {
  TABLA_COLUMN_OPTIONS,
  useAccountsTablaColumnPrefs,
  type TablaTableId,
} from "./accounts-tabla-prefs";
import { SocialPlatformLogo } from "@/app/(dashboard)/accounts/social-platform-logos";
import type { SerializedAccountTableRow } from "./accounts-tabla-types";

export type { SerializedAccountTableRow } from "./accounts-tabla-types";

const PLATFORM_LABEL: Record<string, string> = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  X: "X",
  TIKTOK: "TikTok",
};

const PLATFORM_ORDER = ["INSTAGRAM", "FACEBOOK", "X", "TIKTOK"] as const;
type PlatformKey = (typeof PLATFORM_ORDER)[number];

function AccountRedesBadges({ doc }: { doc: StructuredSocialAccountDoc }) {
  const present = new Set(
    (doc.socialNetworks ?? []).map((n) => n.platform as PlatformKey),
  );
  const active = PLATFORM_ORDER.filter((p) => present.has(p));
  if (active.length === 0) {
    return <span className="text-[var(--muted)]">—</span>;
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {active.map((p) => (
        <span
          key={p}
          className="inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--background)] shadow-sm"
          title={PLATFORM_LABEL[p]}
        >
          <SocialPlatformLogo platform={p} className="size-7" />
        </span>
      ))}
    </div>
  );
}

/** Una plataforma con logo real (misma línea visual que en la columna Plataformas del resumen). */
function PlatformBadgeCell({ platform }: { platform: SocialNetwork["platform"] }) {
  const pk = platform as PlatformKey;
  if ((PLATFORM_ORDER as readonly string[]).includes(pk)) {
    return (
      <span
        className="inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--background)] shadow-sm"
        title={PLATFORM_LABEL[pk]}
      >
        <SocialPlatformLogo platform={pk} className="size-7" />
      </span>
    );
  }
  return (
    <span className="text-sm font-medium text-[var(--foreground)]" title={platform}>
      {platform}
    </span>
  );
}

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [ok, setOk] = useState(false);
  const onCopy = useCallback(async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setOk(true);
      setTimeout(() => setOk(false), 1600);
    } catch {
      /* ignore */
    }
  }, [text]);
  if (!text) return null;
  return (
    <button
      type="button"
      onClick={onCopy}
      className="ml-1 inline-flex size-7 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--muted-bg)]/60 hover:text-[var(--foreground)] transition"
      aria-label={label}
      title={ok ? "Copiado" : "Copiar"}
    >
      {ok ? (
        <span className="text-xs text-emerald-600 dark:text-emerald-400">✓</span>
      ) : (
        <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        </svg>
      )}
    </button>
  );
}

function PasswordCell({
  value,
  showAll,
}: {
  value: string | undefined;
  showAll: boolean;
}) {
  const [local, setLocal] = useState(false);
  const reveal = showAll || local;
  if (!value) return <span className="text-[var(--muted)]">—</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 font-mono text-sm">
      {reveal ? value : "••••••••"}
      <button
        type="button"
        onClick={() => setLocal((v) => !v)}
        className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent)] hover:bg-[var(--accent)]/10"
      >
        {reveal ? "Ocultar" : "Ver"}
      </button>
      <CopyBtn text={value} label="Copiar contraseña" />
    </span>
  );
}

const SECTION_IDS = {
  resumen: "tabla-resumen",
  redes: "tabla-redes",
  datos: "tabla-datos-clave",
  /** Filas `team` del documento: contactos de la cuenta. */
  equipo: "tabla-contactos",
  /** Filas `contacts`: solo terminología y lineamientos. */
  contactos: "tabla-terminologias",
} as const;

/** Encabezado de tabla neutro (el color lo aporta cada fila según el área). */
const TABLA_HEAD_ROW = "border-b border-[var(--border)] bg-[var(--muted-bg)]/40";
const TABLA_EMPTY_ROW = "border-b border-[var(--border)]/60 bg-[var(--muted-bg)]/20";

/**
 * Tinte por área (cuenta): todas las filas de una misma área comparten un color, otra área otro, etc.
 * El índice se asigna por orden alfabético de slug para que sea estable.
 */
const AREA_PALETTE = [
  {
    row: "border-b border-[var(--border)]/60 bg-sky-500/[0.07] hover:bg-sky-500/14 dark:bg-sky-500/[0.1] dark:hover:bg-sky-500/18 transition",
    card: "rounded-2xl border border-sky-500/30 bg-sky-500/[0.06] dark:border-sky-500/35 dark:bg-sky-500/[0.09] p-4",
  },
  {
    row: "border-b border-[var(--border)]/60 bg-violet-500/[0.07] hover:bg-violet-500/14 dark:bg-violet-500/[0.1] dark:hover:bg-violet-500/18 transition",
    card: "rounded-2xl border border-violet-500/30 bg-violet-500/[0.06] dark:border-violet-500/35 dark:bg-violet-500/[0.09] p-4",
  },
  {
    row: "border-b border-[var(--border)]/60 bg-amber-500/[0.08] hover:bg-amber-500/15 dark:bg-amber-500/[0.1] dark:hover:bg-amber-500/17 transition",
    card: "rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] dark:border-amber-500/35 dark:bg-amber-500/[0.1] p-4",
  },
  {
    row: "border-b border-[var(--border)]/60 bg-emerald-500/[0.07] hover:bg-emerald-500/14 dark:bg-emerald-500/[0.1] dark:hover:bg-emerald-500/18 transition",
    card: "rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] dark:border-emerald-500/35 dark:bg-emerald-500/[0.09] p-4",
  },
  {
    row: "border-b border-[var(--border)]/60 bg-orange-500/[0.07] hover:bg-orange-500/14 dark:bg-orange-500/[0.1] dark:hover:bg-orange-500/17 transition",
    card: "rounded-2xl border border-orange-500/30 bg-orange-500/[0.06] dark:border-orange-500/35 dark:bg-orange-500/[0.09] p-4",
  },
  {
    row: "border-b border-[var(--border)]/60 bg-rose-500/[0.07] hover:bg-rose-500/14 dark:bg-rose-500/[0.1] dark:hover:bg-rose-500/18 transition",
    card: "rounded-2xl border border-rose-500/30 bg-rose-500/[0.06] dark:border-rose-500/35 dark:bg-rose-500/[0.09] p-4",
  },
  {
    row: "border-b border-[var(--border)]/60 bg-cyan-500/[0.07] hover:bg-cyan-500/14 dark:bg-cyan-500/[0.1] dark:hover:bg-cyan-500/18 transition",
    card: "rounded-2xl border border-cyan-500/30 bg-cyan-500/[0.06] dark:border-cyan-500/35 dark:bg-cyan-500/[0.09] p-4",
  },
  {
    row: "border-b border-[var(--border)]/60 bg-fuchsia-500/[0.07] hover:bg-fuchsia-500/14 dark:bg-fuchsia-500/[0.1] dark:hover:bg-fuchsia-500/18 transition",
    card: "rounded-2xl border border-fuchsia-500/30 bg-fuchsia-500/[0.06] dark:border-fuchsia-500/35 dark:bg-fuchsia-500/[0.09] p-4",
  },
  {
    row: "border-b border-[var(--border)]/60 bg-lime-500/[0.09] hover:bg-lime-500/16 dark:bg-lime-500/[0.12] dark:hover:bg-lime-500/20 transition",
    card: "rounded-2xl border border-lime-500/35 bg-lime-500/[0.08] dark:border-lime-500/40 dark:bg-lime-500/[0.11] p-4",
  },
  {
    row: "border-b border-[var(--border)]/60 bg-indigo-500/[0.07] hover:bg-indigo-500/14 dark:bg-indigo-500/[0.1] dark:hover:bg-indigo-500/18 transition",
    card: "rounded-2xl border border-indigo-500/30 bg-indigo-500/[0.06] dark:border-indigo-500/35 dark:bg-indigo-500/[0.09] p-4",
  },
] as const;

function areaPaletteForSlug(
  slug: string,
  indexBySlug: Map<string, number>,
): (typeof AREA_PALETTE)[number] {
  const idx = indexBySlug.get(slug) ?? 0;
  return AREA_PALETTE[idx % AREA_PALETTE.length];
}

/** Texto de fila: neutro según tema; el tinte queda solo en el fondo (evita choque con acentos de color). */
const AREA_ROW_TEXT = "text-neutral-950 dark:text-neutral-100";

/** Nombre del área (sin ficha /accounts/[slug]; solo lista y vista tabular). */
const AREA_NAME_TEXT =
  "font-semibold text-neutral-950 dark:text-neutral-100";

/** Etiqueta en “Datos clave”: aspecto de tag / mención (@usuario, etc.). */
function HighlightLabelBadge({ text }: { text: string }) {
  const t = text.trim();
  if (!t) {
    return <span className="text-xs text-[var(--muted)]">—</span>;
  }
  return (
    <span
      className="inline-flex w-fit max-w-full flex-wrap break-words items-center rounded-lg border border-[var(--border)] bg-[var(--muted-bg)]/55 px-2 py-1 text-left text-[11px] font-semibold leading-tight text-[var(--foreground)] shadow-sm dark:bg-[var(--muted-bg)]/35"
      title={t}
    >
      {t}
    </span>
  );
}

function areaRowClass(slug: string, indexBySlug: Map<string, number>): string {
  return `${areaPaletteForSlug(slug, indexBySlug).row} ${AREA_ROW_TEXT}`;
}

function terminologyTermsLines(c: SocialAccountContact): string[] {
  const fromTerms = (c.terms ?? []).map((t) => t.trim()).filter(Boolean);
  if (fromTerms.length > 0) return fromTerms;
  const legacy = (c.name ?? "").trim();
  return legacy ? [legacy] : [];
}

function TerminologyTermsCell({ c }: { c: SocialAccountContact }) {
  const items = terminologyTermsLines(c);
  if (items.length === 0) {
    return <span className="text-[var(--muted)]">—</span>;
  }
  return (
    <ul className="max-w-md list-disc space-y-1 pl-4 text-sm leading-snug">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}

function TerminologyHeadingCell({ c }: { c: SocialAccountContact }) {
  const h = (c.heading ?? "").trim();
  if (h) {
    return <span className="text-sm font-medium">{h}</span>;
  }
  return <span className="text-[var(--muted)]">—</span>;
}

function TerminologyGuidelinesCell({ c }: { c: SocialAccountContact }) {
  const g = (c.sensitiveGuidelines ?? "").trim();
  if (!g) {
    return <span className="text-[var(--muted)]">—</span>;
  }
  return (
    <p className="max-w-xl whitespace-pre-wrap text-xs leading-relaxed text-[var(--muted)]">{g}</p>
  );
}

function ColumnVisibilityMenu({
  tableId,
  isVisible,
  setVisible,
  label = "Columnas",
}: {
  tableId: TablaTableId;
  isVisible: (t: TablaTableId, id: string) => boolean;
  setVisible: (t: TablaTableId, id: string, v: boolean) => void;
  label?: string;
}) {
  const cols = TABLA_COLUMN_OPTIONS[tableId];
  return (
    <details className="group relative z-20 inline-block text-left">
      <summary className="cursor-pointer list-none rounded-lg border border-[var(--border)] bg-[var(--sidebar)]/30 px-2.5 py-1 text-xs font-medium text-[var(--muted)] hover:text-[var(--foreground)] [&::-webkit-details-marker]:hidden">
        {label}
      </summary>
      <div className="absolute right-0 mt-1 w-56 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 shadow-lg">
        <p className="mb-2 text-[10px] font-bold uppercase text-[var(--muted)]">Mostrar u ocultar</p>
        <ul className="max-h-64 space-y-2 overflow-y-auto">
          {cols.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isVisible(tableId, c.id)}
                  disabled={c.required}
                  onChange={(e) => setVisible(tableId, c.id, e.target.checked)}
                  className="size-4 rounded border-[var(--border)] accent-[var(--accent)]"
                />
                {c.label}
              </label>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

function EditIconButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--muted-bg)]/60 hover:text-[var(--foreground)] transition"
    >
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M11.5 2.5a1.41 1.41 0 012 2L5 13H2.5v-2.5L11.5 2.5z" />
      </svg>
    </button>
  );
}

function countCols(
  tableId: TablaTableId,
  isVisible: (t: TablaTableId, id: string) => boolean,
  editMode: boolean,
): number {
  let n = 1;
  for (const c of TABLA_COLUMN_OPTIONS[tableId]) {
    if (isVisible(tableId, c.id)) n++;
  }
  if (editMode) n++;
  return n;
}

export function AccountsDataTableClient({
  rows,
  isAdmin,
  initialColumnPrefs,
}: {
  rows: SerializedAccountTableRow[];
  /** Solo admin: modo edición, modales y columnas de acciones. Editor: lectura + contraseñas. */
  isAdmin: boolean;
  /** Preferencias guardadas en servidor (por usuario); si es `null`, se usa localStorage. */
  initialColumnPrefs?: PrefsState | null;
}) {
  const router = useRouter();
  const persistSeq = useRef(0);
  const { isVisible, setVisible, editMode, setEditMode } = useAccountsTablaColumnPrefs({
    initialFromServer: initialColumnPrefs,
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [editTarget, setEditTarget] = useState<TablaEditTarget | null>(null);
  const [localRows, setLocalRows] = useState(rows);
  const [persistError, setPersistError] = useState<string | null>(null);

  useEffect(() => {
    setLocalRows(rows);
  }, [rows]);

  const handlePersist = useCallback(
    (payload: TablaPersistPayload) => {
      const seq = ++persistSeq.current;
      let snapshot: SerializedAccountTableRow[] = [];
      setPersistError(null);
      setLocalRows((prev) => {
        snapshot = structuredClone(prev);
        return payload.apply(prev);
      });
      setEditTarget(null);
      void (async () => {
        const result = await payload.run();
        if (seq !== persistSeq.current) {
          startTransition(() => router.refresh());
          return;
        }
        if ("error" in result) {
          if (result.resync) {
            setPersistError(result.error);
            startTransition(() => router.refresh());
          } else {
            setLocalRows(snapshot);
            setPersistError(result.error);
          }
          return;
        }
        startTransition(() => router.refresh());
      })();
    },
    [router],
  );

  /** Edición solo en ≥ md (768px); en móvil no se muestra UI de admin. */
  const [isMdUp, setIsMdUp] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setIsMdUp(mq.matches);
    const onChange = () => setIsMdUp(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const showEdit = isAdmin && editMode && isMdUp;
  /** Menús “Columnas”: solo admin con modo edición activo (persistencia también exige admin en servidor). */
  const showColumnPrefs = isAdmin && editMode;

  useEffect(() => {
    if (!isMdUp) setEditTarget(null);
  }, [isMdUp]);

  useEffect(() => {
    if (!isAdmin) {
      setEditMode(false);
      setEditTarget(null);
    }
  }, [isAdmin, setEditMode]);

  /** Mismo color para todas las filas de una área (slug), estable entre recargas. */
  const areaIndexBySlug = useMemo(() => {
    const slugs = [...new Set(localRows.map((r) => r.slug))].sort();
    const m = new Map<string, number>();
    slugs.forEach((s, i) => m.set(s, i));
    return m;
  }, [localRows]);

  type NetRow = {
    row: SerializedAccountTableRow;
    netIndex: number;
    platform: SocialNetwork["platform"];
    username?: string;
    password?: string;
    profileUrl?: string;
    notes?: string;
  };
  const networkRows: NetRow[] = useMemo(() => {
    const out: NetRow[] = [];
    for (const row of localRows) {
      (row.doc.socialNetworks ?? []).forEach((n, netIndex) => {
        out.push({
          row,
          netIndex,
          platform: n.platform,
          username: n.username,
          password: n.password,
          profileUrl: n.profileUrl,
          notes: n.notes,
        });
      });
    }
    return out;
  }, [localRows]);

  type TeamRow = {
    row: SerializedAccountTableRow;
    teamIndex: number;
    role: string;
    name: string;
    email?: string;
    phone?: string;
  };
  const teamRows: TeamRow[] = useMemo(() => {
    const out: TeamRow[] = [];
    for (const row of localRows) {
      (row.doc.team ?? []).forEach((m, teamIndex) => {
        out.push({
          row,
          teamIndex,
          role: m.role,
          name: m.name,
          email: m.email,
          phone: m.phone,
        });
      });
    }
    return out;
  }, [localRows]);

  type ContactRow = {
    row: SerializedAccountTableRow;
    contactIndex: number;
    contact: NonNullable<StructuredSocialAccountDoc["contacts"]>[number];
  };
  const contactRows: ContactRow[] = useMemo(() => {
    const out: ContactRow[] = [];
    for (const row of localRows) {
      (row.doc.contacts ?? []).forEach((c, contactIndex) => {
        out.push({ row, contactIndex, contact: c });
      });
    }
    return out;
  }, [localRows]);

  /** Al menos una etiqueta de datos clave con texto (no solo "—"). */
  const hasAnyHighlight = useMemo(
    () =>
      localRows.some((r) =>
        (r.doc.highlights ?? []).some((h) => String(h.label ?? "").trim().length > 0),
      ),
    [localRows],
  );

  /**
   * Tablas sin filas útiles: ocultas para editor/lector; solo admin las ve vacías para cargarlas.
   */
  const showRedesSection = isAdmin || networkRows.length > 0;
  const showDatosSection = isAdmin || hasAnyHighlight;
  const showEquipoSection = isAdmin || teamRows.length > 0;
  const showContactosSection = isAdmin || contactRows.length > 0;

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const v = isVisible;
  const cc = countCols("cuentas", v, showEdit);
  const cRedes = countCols("redes", v, showEdit);
  const cDatos = countCols("datos", v, showEdit);
  const cEquipo = countCols("equipo", v, showEdit);
  const cContactos = countCols("contactos", v, showEdit);

  /** Tablas: scroll horizontal táctil; ancho completo del contenedor. */
  const scrollTableWrap =
    "mt-3 w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-xl border border-[var(--border)] [-webkit-overflow-scrolling:touch]";

  const sectionBar = (children: ReactNode) => (
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  );

  const addBtn =
    "text-xs font-medium rounded-lg border border-[var(--border)] px-2.5 py-1 text-[var(--foreground)] hover:bg-[var(--muted-bg)]/50 transition";
  const toolbarCheck =
    "flex cursor-pointer items-center gap-2 py-1 text-sm touch-manipulation";
  const toolbarInput = "size-4 rounded border-[var(--border)] accent-[var(--accent)]";
  const toolbarLabel = "font-medium text-[var(--foreground)]";

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1400px] space-y-10 pb-8">
      {isAdmin ? (
        <AccountsTablaModals
          target={editTarget}
          rows={localRows}
          onClose={() => setEditTarget(null)}
          onPersist={handlePersist}
          redesNotasColumnVisible={v("redes", "notes")}
        />
      ) : null}

      {persistError ? (
        <div
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          role="alert"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p>{persistError}</p>
            <button
              type="button"
              onClick={() => setPersistError(null)}
              className="shrink-0 text-xs font-medium underline"
            >
              Cerrar
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[var(--border)]/60 pb-4">
        <label className={toolbarCheck}>
          <input
            type="checkbox"
            checked={showPasswords}
            onChange={(e) => setShowPasswords(e.target.checked)}
            className={toolbarInput}
          />
          <span className={toolbarLabel}>Mostrar contraseñas</span>
        </label>
        {isAdmin ? (
          <label className={toolbarCheck}>
            <input
              type="checkbox"
              checked={editMode}
              onChange={(e) => {
                setEditMode(e.target.checked);
                setEditTarget(null);
              }}
              className={toolbarInput}
            />
            <span className={toolbarLabel}>Modo edición</span>
          </label>
        ) : null}
      </div>

      <nav
        className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--muted)]"
        aria-label="Ir a sección"
      >
        {(
          [
            ["Áreas", SECTION_IDS.resumen, true],
            ["Redes", SECTION_IDS.redes, showRedesSection],
            ["Datos clave", SECTION_IDS.datos, showDatosSection],
            ["Contactos", SECTION_IDS.equipo, showEquipoSection],
            ["Terminologías", SECTION_IDS.contactos, showContactosSection],
          ] as const
        )
          .filter(([, , visible]) => visible)
          .map(([label, id]) => (
            <button
              key={id}
              type="button"
              onClick={() => scrollTo(id)}
              className="text-[var(--foreground)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--accent)]"
            >
              {label}
            </button>
          ))}
      </nav>

      {/* ── ÁREAS ── */}
      <section id={SECTION_IDS.resumen} className="scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 text-xl font-bold tracking-tight text-[var(--foreground)]">
            <span className="h-5 w-0.5 shrink-0 rounded-sm bg-[var(--accent)]" aria-hidden />
            Áreas
          </h2>
          {showColumnPrefs
            ? sectionBar(
                <ColumnVisibilityMenu tableId="cuentas" isVisible={v} setVisible={setVisible} />,
              )
            : null}
        </div>

        <div className={scrollTableWrap}>
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className={TABLA_HEAD_ROW}>
                <th className="px-4 py-3 font-semibold text-[var(--foreground)]">Área</th>
                {v("cuentas", "email") ? (
                  <th className="px-4 py-3 font-semibold text-[var(--foreground)]">Correo</th>
                ) : null}
                {v("cuentas", "networks") ? (
                  <th className="px-4 py-3 font-semibold text-[var(--foreground)]">Plataformas</th>
                ) : null}
                {v("cuentas", "updated") ? (
                  <th className="px-4 py-3 font-semibold text-[var(--foreground)] whitespace-nowrap">Actualizado</th>
                ) : null}
                {showEdit ? (
                  <th className="w-px whitespace-nowrap px-2 py-3 text-center font-semibold text-[var(--foreground)]">Editar</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {localRows.length === 0 ? (
                <tr className={TABLA_EMPTY_ROW}>
                  <td colSpan={Math.max(cc, 1)} className="px-4 py-8 text-center text-[var(--muted)]">
                    No hay áreas registradas.
                  </td>
                </tr>
              ) : (
                localRows.map((r) => (
                  <tr key={r.id} className={areaRowClass(r.slug, areaIndexBySlug)}>
                    <td className="px-4 py-3 align-top">
                      <span className={AREA_NAME_TEXT}>{r.name}</span>
                    </td>
                    {v("cuentas", "email") ? (
                      <td className="px-4 py-3 align-top">
                        {r.doc.email ? (
                          <span className="inline-flex items-center break-all font-mono text-xs">
                            <a href={`mailto:${r.doc.email}`} className="text-[var(--accent)] hover:underline">
                              {r.doc.email}
                            </a>
                            <CopyBtn text={r.doc.email} label="Copiar correo" />
                          </span>
                        ) : (
                          <span className="text-[var(--muted)]">—</span>
                        )}
                      </td>
                    ) : null}
                    {v("cuentas", "networks") ? (
                      <td className="min-w-[140px] px-4 py-3 align-top">
                        <AccountRedesBadges doc={r.doc} />
                      </td>
                    ) : null}
                    {v("cuentas", "updated") ? (
                      <td className="whitespace-nowrap px-4 py-3 align-top text-xs text-[var(--muted)]">
                        {new Date(r.updatedAt).toLocaleDateString("es-AR", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                    ) : null}
                    {showEdit ? (
                      <td className="px-2 py-3 align-middle text-center">
                        <EditIconButton label="Editar cuenta" onClick={() => setEditTarget({ kind: "cuenta", row: r })} />
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── REDES ── (solo admin si no hay redes cargadas) */}
      {showRedesSection ? (
      <section id={SECTION_IDS.redes} className="scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 text-xl font-bold tracking-tight text-[var(--foreground)]">
            <span className="h-5 w-0.5 shrink-0 rounded-sm bg-[var(--accent)]" aria-hidden />
            Redes y credenciales
          </h2>
          {sectionBar(
            <>
              {showEdit ? (
                <button type="button" onClick={() => setEditTarget({ kind: "networkAdd" })} className={addBtn}>
                  + Red
                </button>
              ) : null}
              {showColumnPrefs ? (
                <ColumnVisibilityMenu tableId="redes" isVisible={v} setVisible={setVisible} />
              ) : null}
            </>,
          )}
        </div>

        <div className={scrollTableWrap}>
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className={TABLA_HEAD_ROW}>
                <th className="px-3 py-2.5 font-semibold text-[var(--foreground)]">Área</th>
                {v("redes", "platform") ? <th className="px-3 py-2.5 font-semibold text-[var(--foreground)]">Plataforma</th> : null}
                {v("redes", "username") ? <th className="px-3 py-2.5 font-semibold text-[var(--foreground)]">Usuario</th> : null}
                {v("redes", "password") ? <th className="px-3 py-2.5 font-semibold text-[var(--foreground)]">Contraseña</th> : null}
                {v("redes", "profile") ? <th className="px-3 py-2.5 font-semibold text-[var(--foreground)]">Perfil</th> : null}
                {v("redes", "notes") ? <th className="px-3 py-2.5 font-semibold text-[var(--foreground)]">Notas</th> : null}
                {showEdit ? <th className="w-px px-2 py-2.5 text-center font-semibold text-[var(--foreground)]">Editar</th> : null}
              </tr>
            </thead>
            <tbody>
              {networkRows.length === 0 ? (
                <tr className={TABLA_EMPTY_ROW}>
                  <td colSpan={Math.max(cRedes, 1)} className="px-4 py-8 text-center text-[var(--muted)]">
                    No hay redes registradas.
                  </td>
                </tr>
              ) : (
                networkRows.map((nr) => (
                  <tr key={`${nr.row.id}-${nr.netIndex}`} className={areaRowClass(nr.row.slug, areaIndexBySlug)}>
                    <td className="px-3 py-2.5 align-top">
                      <span className={AREA_NAME_TEXT}>{nr.row.name}</span>
                    </td>
                    {v("redes", "platform") ? (
                      <td className="px-3 py-2.5 align-top">
                        <PlatformBadgeCell platform={nr.platform} />
                      </td>
                    ) : null}
                    {v("redes", "username") ? (
                      <td className="px-3 py-2.5 align-top font-mono text-xs">
                        {nr.username ? (
                          <span className="inline-flex items-center">
                            {nr.username}
                            <CopyBtn text={nr.username} label="Copiar usuario" />
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    ) : null}
                    {v("redes", "password") ? (
                      <td className="px-3 py-2.5 align-top">
                        <PasswordCell value={nr.password} showAll={showPasswords} />
                      </td>
                    ) : null}
                    {v("redes", "profile") ? (
                      <td className="max-w-[200px] px-3 py-2.5 align-top break-all text-xs">
                        {nr.profileUrl ? (
                          <a href={nr.profileUrl} target="_blank" rel="noreferrer" className="text-[var(--accent)] hover:underline">
                            Abrir
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                    ) : null}
                    {v("redes", "notes") ? (
                      <td className="max-w-xs px-3 py-2.5 align-top text-xs text-[var(--muted)]">{nr.notes || "—"}</td>
                    ) : null}
                    {showEdit ? (
                      <td className="px-2 py-2.5 text-center align-middle">
                        <EditIconButton
                          label="Editar red"
                          onClick={() =>
                            setEditTarget({ kind: "networkEdit", row: nr.row, netIndex: nr.netIndex })
                          }
                        />
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
      ) : null}

      {/* ── DATOS CLAVE ── (solo admin si no hay etiquetas) */}
      {showDatosSection ? (
      <section id={SECTION_IDS.datos} className="scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 text-xl font-bold tracking-tight text-[var(--foreground)]">
            <span className="h-5 w-0.5 shrink-0 rounded-sm bg-[var(--accent)]" aria-hidden />
            Datos clave
          </h2>
          {sectionBar(
            <>
              {showEdit ? (
                <button type="button" onClick={() => setEditTarget({ kind: "highlightAdd" })} className={addBtn}>
                  + Etiquetas
                </button>
              ) : null}
              {showColumnPrefs ? (
                <ColumnVisibilityMenu tableId="datos" isVisible={v} setVisible={setVisible} />
              ) : null}
            </>,
          )}
        </div>

        <div className={scrollTableWrap}>
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className={TABLA_HEAD_ROW}>
                <th className="px-4 py-3 font-semibold">Área</th>
                {v("datos", "label") ? <th className="px-4 py-3 font-semibold">Etiquetas</th> : null}
                {showEdit ? <th className="w-px px-2 py-3 text-center font-semibold">Editar</th> : null}
              </tr>
            </thead>
            <tbody>
              {localRows.length === 0 ? (
                <tr className={TABLA_EMPTY_ROW}>
                  <td colSpan={Math.max(cDatos, 1)} className="px-4 py-8 text-center text-[var(--muted)]">
                    No hay áreas registradas.
                  </td>
                </tr>
              ) : (
                localRows.map((r) => {
                  const highlights = r.doc.highlights ?? [];
                  return (
                    <tr key={r.id} className={areaRowClass(r.slug, areaIndexBySlug)}>
                      <td className="px-4 py-3 align-top">
                        <span className={AREA_NAME_TEXT}>{r.name}</span>
                      </td>
                      {v("datos", "label") ? (
                        <td className="px-4 py-3 align-top">
                          {highlights.length ? (
                            <div className="flex min-w-0 max-w-[22rem] flex-wrap content-start items-start gap-x-1 gap-y-1 sm:max-w-md lg:max-w-lg">
                              {highlights.map((h, i) => (
                                <HighlightLabelBadge key={`${r.id}-lb-${i}`} text={h.label} />
                              ))}
                            </div>
                          ) : (
                            <span className="text-[var(--muted)]">—</span>
                          )}
                        </td>
                      ) : null}
                      {showEdit ? (
                        <td className="px-2 py-3 align-top">
                          <EditIconButton
                            label="Editar etiquetas de datos clave"
                            onClick={() => setEditTarget({ kind: "highlightBulk", row: r })}
                          />
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
      ) : null}

      {/* ── CONTACTOS (datos `team` en el documento) ── */}
      {showEquipoSection ? (
      <section id={SECTION_IDS.equipo} className="scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 text-xl font-bold tracking-tight text-[var(--foreground)]">
            <span className="h-5 w-0.5 shrink-0 rounded-sm bg-[var(--accent)]" aria-hidden />
            Contactos
          </h2>
          {sectionBar(
            <>
              {showEdit ? (
                <button type="button" onClick={() => setEditTarget({ kind: "teamAdd" })} className={addBtn}>
                  + Contacto
                </button>
              ) : null}
              {showColumnPrefs ? (
                <ColumnVisibilityMenu tableId="equipo" isVisible={v} setVisible={setVisible} />
              ) : null}
            </>,
          )}
        </div>

        <div className={scrollTableWrap}>
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className={TABLA_HEAD_ROW}>
                <th className="px-4 py-3 font-semibold">Área</th>
                {v("equipo", "role") ? <th className="px-4 py-3 font-semibold">Rol</th> : null}
                {v("equipo", "name") ? <th className="px-4 py-3 font-semibold">Nombre</th> : null}
                {v("equipo", "email") ? <th className="px-4 py-3 font-semibold">Correo</th> : null}
                {v("equipo", "phone") ? <th className="px-4 py-3 font-semibold">Teléfono</th> : null}
                {showEdit ? <th className="w-px px-2 py-3 text-center font-semibold">Editar</th> : null}
              </tr>
            </thead>
            <tbody>
              {teamRows.length === 0 ? (
                <tr className={TABLA_EMPTY_ROW}>
                  <td colSpan={Math.max(cEquipo, 1)} className="px-4 py-8 text-center text-[var(--muted)]">
                    Sin contactos registrados.
                  </td>
                </tr>
              ) : (
                teamRows.map((tr) => (
                  <tr key={`${tr.row.id}-tm-${tr.teamIndex}`} className={areaRowClass(tr.row.slug, areaIndexBySlug)}>
                    <td className="px-4 py-3 align-top">
                      <span className={AREA_NAME_TEXT}>{tr.row.name}</span>
                    </td>
                    {v("equipo", "role") ? <td className="px-4 py-3 align-top text-sm">{tr.role}</td> : null}
                    {v("equipo", "name") ? <td className="px-4 py-3 align-top font-medium">{tr.name}</td> : null}
                    {v("equipo", "email") ? (
                      <td className="px-4 py-3 align-top break-all font-mono text-xs">
                        {tr.email ? (
                          <span className="inline-flex items-center">
                            <a href={`mailto:${tr.email}`} className="text-[var(--accent)] hover:underline">{tr.email}</a>
                            <CopyBtn text={tr.email} label="Copiar correo" />
                          </span>
                        ) : "—"}
                      </td>
                    ) : null}
                    {v("equipo", "phone") ? (
                      <td className="px-4 py-3 align-top font-mono text-xs">
                        {tr.phone ? (
                          <span className="inline-flex items-center">
                            <a href={`tel:${tr.phone}`} className="hover:underline">{tr.phone}</a>
                            <CopyBtn text={tr.phone} label="Copiar teléfono" />
                          </span>
                        ) : "—"}
                      </td>
                    ) : null}
                    {showEdit ? (
                      <td className="px-2 py-3 text-center">
                        <EditIconButton
                          label="Editar contacto"
                          onClick={() =>
                            setEditTarget({ kind: "teamEdit", row: tr.row, teamIndex: tr.teamIndex })
                          }
                        />
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
      ) : null}

      {/* ── TERMINOLOGÍAS (bloques por área: términos, lineamientos, temas sensibles) ── */}
      {showContactosSection ? (
      <section id={SECTION_IDS.contactos} className="scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 text-xl font-bold tracking-tight text-[var(--foreground)]">
            <span className="h-5 w-0.5 shrink-0 rounded-sm bg-[var(--accent)]" aria-hidden />
            Terminologías
          </h2>
          {sectionBar(
            <>
              {showEdit ? (
                <button type="button" onClick={() => setEditTarget({ kind: "contactAdd" })} className={addBtn}>
                  + Bloque
                </button>
              ) : null}
              {showColumnPrefs ? (
                <ColumnVisibilityMenu tableId="contactos" isVisible={v} setVisible={setVisible} />
              ) : null}
            </>,
          )}
        </div>

        <div className={scrollTableWrap}>
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className={TABLA_HEAD_ROW}>
                <th className="px-4 py-3 font-semibold">Área</th>
                {v("contactos", "heading") ? (
                  <th className="min-w-[10rem] px-4 py-3 font-semibold">Título / ámbito</th>
                ) : null}
                {v("contactos", "terms") ? <th className="min-w-[12rem] px-4 py-3 font-semibold">Términos</th> : null}
                {v("contactos", "sensitiveGuidelines") ? (
                  <th className="min-w-[14rem] px-4 py-3 font-semibold">Temas sensibles / no publicar</th>
                ) : null}
                {showEdit ? <th className="w-px px-2 py-3 text-center font-semibold">Editar</th> : null}
              </tr>
            </thead>
            <tbody>
              {contactRows.length === 0 ? (
                <tr className={TABLA_EMPTY_ROW}>
                  <td colSpan={Math.max(cContactos, 1)} className="px-4 py-8 text-center text-[var(--muted)]">
                    Sin bloques de terminología cargados.
                  </td>
                </tr>
              ) : (
                contactRows.map((cr) => {
                  const c = cr.contact;
                  return (
                    <tr key={`${cr.row.id}-c-${cr.contactIndex}`} className={areaRowClass(cr.row.slug, areaIndexBySlug)}>
                      <td className="px-4 py-3 align-top">
                        <span className={AREA_NAME_TEXT}>{cr.row.name}</span>
                      </td>
                      {v("contactos", "heading") ? (
                        <td className="px-4 py-3 align-top">
                          <TerminologyHeadingCell c={c} />
                        </td>
                      ) : null}
                      {v("contactos", "terms") ? (
                        <td className="px-4 py-3 align-top">
                          <TerminologyTermsCell c={c} />
                        </td>
                      ) : null}
                      {v("contactos", "sensitiveGuidelines") ? (
                        <td className="px-4 py-3 align-top">
                          <TerminologyGuidelinesCell c={c} />
                        </td>
                      ) : null}
                      {showEdit ? (
                        <td className="px-2 py-3 text-center">
                          <EditIconButton
                            label="Editar bloque de terminología"
                            onClick={() =>
                              setEditTarget({
                                kind: "contactEdit",
                                row: cr.row,
                                contactIndex: cr.contactIndex,
                              })
                            }
                          />
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
      ) : null}
    </div>
  );
}
