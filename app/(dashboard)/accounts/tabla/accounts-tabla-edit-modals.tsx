"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Select } from "@/components/select";
import {
  saveSocialAccountStructuredAction,
  updateSocialAccountNameAction,
} from "@/app/actions/social-account-docs";
import {
  InlineEditContact,
  InlineEditNetwork,
  InlineEditTeam,
} from "@/app/(dashboard)/accounts/account-doc-inline-editors";
import {
  structuredSocialAccountDocSchema,
  type SocialAccountContact,
  type SocialNetwork,
  type StructuredSocialAccountDoc,
  type TeamMember,
} from "@/lib/social-account-doc/schema";
import { PendingLabel } from "@/components/button-spinner";
import type { SerializedAccountTableRow } from "./accounts-tabla-types";

export type TablaEditTarget =
  | { kind: "cuenta"; row: SerializedAccountTableRow }
  | { kind: "networkAdd"; slug?: string }
  | { kind: "networkEdit"; row: SerializedAccountTableRow; netIndex: number }
  | { kind: "teamAdd"; slug?: string }
  | { kind: "teamEdit"; row: SerializedAccountTableRow; teamIndex: number }
  | { kind: "contactAdd"; slug?: string }
  | { kind: "contactEdit"; row: SerializedAccountTableRow; contactIndex: number }
  | { kind: "highlightAdd"; slug?: string }
  | { kind: "highlightBulk"; row: SerializedAccountTableRow };

export type TablaPersistRunResult =
  | { ok: true }
  | { error: string; resync?: boolean };

export type TablaPersistPayload = {
  apply: (prev: SerializedAccountTableRow[]) => SerializedAccountTableRow[];
  run: () => Promise<TablaPersistRunResult>;
};

function cloneDoc(doc: StructuredSocialAccountDoc): StructuredSocialAccountDoc {
  return structuredSocialAccountDocSchema.parse(JSON.parse(JSON.stringify(doc)));
}

function ModalBackdrop({
  title,
  children,
  onClose,
  closeDisabled,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  /** Evita cerrar el modal mientras hay una operación en curso */
  closeDisabled?: boolean;
}) {
  return (
    <div
      className="liquid-glass-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal
      aria-labelledby="tabla-modal-title"
    >
      <div className="liquid-glass max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 id="tabla-modal-title" className="text-lg font-bold tracking-tight text-[var(--foreground)]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--muted-bg)]/60 hover:text-[var(--foreground)] disabled:pointer-events-none disabled:opacity-40"
            aria-label="Cerrar"
          >
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AccountSelect({
  rows,
  value,
  onChange,
  label = "Cuenta",
  disabled,
}: {
  rows: SerializedAccountTableRow[];
  value: string;
  onChange: (slug: string) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <div className="mb-4 space-y-1">
      <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">{label}</label>
      <Select
        value={value}
        disabled={disabled}
        onChange={onChange}
        placeholder="Elegí una cuenta…"
        aria-label={label}
        options={rows.map((r) => ({
          value: r.slug,
          label: r.name,
        }))}
      />
    </div>
  );
}

function collectKnownLabelsFromRows(rows: SerializedAccountTableRow[]): string[] {
  const s = new Set<string>();
  for (const r of rows) {
    for (const h of r.doc.highlights ?? []) {
      const t = h.label.trim();
      if (t) s.add(t);
    }
  }
  return [...s].sort((a, b) => a.localeCompare(b, "es"));
}

function highlightsFromLabelsText(
  labelsText: string,
  previous: StructuredSocialAccountDoc["highlights"],
): StructuredSocialAccountDoc["highlights"] {
  const lines = labelsText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  return lines.map((label, i) => ({
    label,
    value: previous[i]?.value ?? "",
    barPercent: previous[i]?.barPercent,
  }));
}

function HighlightLabelsBulkModal({
  rows,
  fixedRow,
  initialSlug,
  busy,
  err,
  onClose,
  onSubmit,
}: {
  rows: SerializedAccountTableRow[];
  fixedRow: SerializedAccountTableRow | null;
  initialSlug: string;
  busy: boolean;
  err: string | null;
  onClose: () => void;
  onSubmit: (slug: string, highlights: StructuredSocialAccountDoc["highlights"]) => void;
}) {
  const [slug, setSlug] = useState(fixedRow?.slug ?? initialSlug ?? "");
  const known = useMemo(() => collectKnownLabelsFromRows(rows), [rows]);

  const initialLabels = useMemo(() => {
    if (fixedRow) {
      return (fixedRow.doc.highlights ?? []).map((h) => h.label).join("\n");
    }
    const r = rows.find((x) => x.slug === initialSlug);
    return (r?.doc.highlights ?? []).map((h) => h.label).join("\n");
  }, [fixedRow, initialSlug, rows]);

  const [labelsText, setLabelsText] = useState(initialLabels);

  useEffect(() => {
    if (fixedRow) return;
    const r = rows.find((x) => x.slug === slug);
    setLabelsText((r?.doc.highlights ?? []).map((h) => h.label).join("\n"));
  }, [slug, fixedRow, rows]);

  const appendKnownLabel = (label: string) => {
    const t = label.trim();
    if (!t) return;
    setLabelsText((prev) => {
      const p = prev.trim();
      return p ? `${p}\n${t}` : t;
    });
  };

  const handleSave = () => {
    const r = fixedRow ?? rows.find((x) => x.slug === slug);
    if (!r || !slug.trim()) return;
    const prev = r.doc.highlights ?? [];
    onSubmit(slug, highlightsFromLabelsText(labelsText, prev));
  };

  return (
    <ModalBackdrop
      title={fixedRow ? `Datos clave — ${fixedRow.name}` : "Datos clave por área"}
      onClose={onClose}
      closeDisabled={busy}
    >
      {err ? <p className="mb-3 text-sm text-red-600 dark:text-red-400">{err}</p> : null}
      {!fixedRow ? (
        <AccountSelect rows={rows} value={slug} onChange={setSlug} disabled={busy} />
      ) : null}
      <div className="mb-2 space-y-1">
        <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">
          Etiquetas (una por línea)
        </label>
        <textarea
          value={labelsText}
          onChange={(e) => setLabelsText(e.target.value)}
          rows={Math.min(14, Math.max(5, labelsText.split("\n").length + 2))}
          disabled={busy}
          placeholder={"@cuenta1\n@cuenta2"}
          className="w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 font-mono text-sm text-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--accent)]/40 disabled:opacity-50"
        />
      </div>
      {known.length > 0 ? (
        <div className="mt-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">
            Etiquetas ya usadas (tocá para añadir)
          </p>
          <div className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[var(--border)]/60 bg-[var(--muted-bg)]/20 p-2">
            {known.map((k) => (
              <button
                key={k}
                type="button"
                disabled={busy}
                onClick={() => appendKnownLabel(k)}
                className="rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-left text-xs font-medium text-[var(--foreground)] transition hover:border-[var(--accent)]/40 hover:bg-[var(--sidebar)]/50 disabled:opacity-50"
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--muted-bg)]/50 disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={busy || (!fixedRow && !slug.trim())}
          onClick={handleSave}
          className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50"
        >
          <PendingLabel pending={busy} idle="Guardar" busyLabel="Guardando…" />
        </button>
      </div>
    </ModalBackdrop>
  );
}

const emptyNetwork = (): SocialNetwork => ({
  platform: "INSTAGRAM",
  username: undefined,
  password: undefined,
  profileUrl: undefined,
  notes: undefined,
});

const PLATFORM_TABLA_ORDER = ["INSTAGRAM", "FACEBOOK", "X", "TIKTOK"] as const satisfies readonly SocialNetwork["platform"][];

const CUENTA_PLATFORM_OPTIONS: { id: SocialNetwork["platform"]; label: string; short: string }[] = [
  { id: "INSTAGRAM", label: "Instagram", short: "IG" },
  { id: "FACEBOOK", label: "Facebook", short: "FB" },
  { id: "X", label: "X", short: "X" },
  { id: "TIKTOK", label: "TikTok", short: "TT" },
];

/** Mantiene entradas existentes de plataformas activas; quita las demás; agrega stub si falta. */
function applyEnabledPlatforms(
  prev: SocialNetwork[] | undefined,
  enabled: Set<SocialNetwork["platform"]>,
): { next: SocialNetwork[]; willLoseData: boolean } {
  const list = [...(prev ?? [])];
  let willLoseData = false;
  const next: SocialNetwork[] = [];
  for (const n of list) {
    if (enabled.has(n.platform)) {
      next.push(n);
    } else if (n.username || n.password || n.profileUrl || n.notes) {
      willLoseData = true;
    }
  }
  for (const p of PLATFORM_TABLA_ORDER) {
    if (!enabled.has(p)) continue;
    if (!next.some((n) => n.platform === p)) {
      next.push({ platform: p });
    }
  }
  next.sort(
    (a, b) =>
      PLATFORM_TABLA_ORDER.indexOf(a.platform) - PLATFORM_TABLA_ORDER.indexOf(b.platform),
  );
  return { next, willLoseData };
}

function canonicalNetworksJson(list: SocialNetwork[] | undefined): string {
  const x = [...(list ?? [])];
  x.sort(
    (a, b) =>
      PLATFORM_TABLA_ORDER.indexOf(a.platform) - PLATFORM_TABLA_ORDER.indexOf(b.platform),
  );
  return JSON.stringify(x);
}

export function AccountsTablaModals({
  target,
  rows,
  onClose,
  onPersist,
  redesNotasColumnVisible = true,
}: {
  target: TablaEditTarget | null;
  rows: SerializedAccountTableRow[];
  onClose: () => void;
  onPersist: (payload: TablaPersistPayload) => void;
  /** Alineado con columna "Notas" de redes (escritorio); si está oculta, el modal no muestra el campo. */
  redesNotasColumnVisible?: boolean;
}) {
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setErr(null);
  }, [target]);

  const rowBySlug = useCallback(
    (slug: string) => rows.find((r) => r.slug === slug),
    [rows],
  );

  if (!target) return null;

  if (target.kind === "cuenta") {
    const { row } = target;
    return (
      <CuentaEditModal
        key={row.id}
        row={row}
        busy={false}
        err={err}
        onClose={onClose}
        onSubmit={({ name, email, enabledPlatforms }) => {
          setErr(null);
          const trimmedName = name.trim();
          if (!trimmedName) {
            setErr("El nombre es obligatorio.");
            return;
          }

          const nextEmail = email.trim() || undefined;
          const emailChanged = nextEmail !== (row.doc.email ?? undefined);

          const enabledSet = new Set(enabledPlatforms);
          const { next: nextNets, willLoseData } = applyEnabledPlatforms(
            row.doc.socialNetworks,
            enabledSet,
          );
          if (willLoseData) {
            const okDrop = window.confirm(
              "Al desmarcar una red se eliminarán sus filas y credenciales guardadas en el documento. ¿Continuar?",
            );
            if (!okDrop) return;
          }

          const prevCanon = canonicalNetworksJson(row.doc.socialNetworks);
          const nextCanon = canonicalNetworksJson(nextNets);
          const networksChanged = prevCanon !== nextCanon;
          const nameChanged = trimmedName !== row.name;

          const docPatch =
            emailChanged || networksChanged
              ? (() => {
                  const d = cloneDoc(row.doc);
                  d.email = nextEmail;
                  d.socialNetworks = nextNets.length > 0 ? nextNets : undefined;
                  return d;
                })()
              : null;

          if (!nameChanged && !docPatch) {
            onClose();
            return;
          }

          const ts = new Date().toISOString();
          onPersist({
            apply: (all) =>
              all.map((r) =>
                r.slug === row.slug
                  ? {
                      ...r,
                      name: trimmedName,
                      ...(docPatch ? { doc: docPatch, updatedAt: ts } : { updatedAt: ts }),
                    }
                  : r,
              ),
            run: async () => {
              let nameUpdated = false;
              if (nameChanged) {
                const n = await updateSocialAccountNameAction({
                  slug: row.slug,
                  name: trimmedName,
                });
                if ("error" in n) return n;
                nameUpdated = true;
              }
              if (docPatch) {
                const res = await saveSocialAccountStructuredAction({
                  slug: row.slug,
                  doc: docPatch,
                });
                if ("error" in res) {
                  return nameUpdated ? { error: res.error, resync: true } : res;
                }
              }
              return { ok: true };
            },
          });
        }}
      />
    );
  }

  if (target.kind === "networkAdd") {
    return (
      <NetworkAddModal
        rows={rows}
        initialSlug={target.slug ?? ""}
        busy={false}
        err={err}
        onClose={onClose}
        showNotesField={redesNotasColumnVisible}
        onSubmit={(slug, net) => {
          setErr(null);
          const r = rowBySlug(slug);
          if (!r) {
            setErr("Elegí una cuenta");
            return;
          }
          const doc = cloneDoc(r.doc);
          const nets = [...(doc.socialNetworks ?? []), net];
          doc.socialNetworks = nets;
          const ts = new Date().toISOString();
          onPersist({
            apply: (all) =>
              all.map((x) => (x.slug === r.slug ? { ...x, doc, updatedAt: ts } : x)),
            run: async () => saveSocialAccountStructuredAction({ slug: r.slug, doc }),
          });
        }}
      />
    );
  }

  if (target.kind === "networkEdit") {
    const { row, netIndex } = target;
    const nets = row.doc.socialNetworks ?? [];
    const current = nets[netIndex];
    if (!current) {
      onClose();
      return null;
    }
    return (
      <ModalBackdrop title="Editar red" onClose={onClose}>
        {err ? <p className="mb-3 text-sm text-red-600 dark:text-red-400">{err}</p> : null}
        <InlineEditNetwork
          network={current}
          pending={false}
          formLocked={false}
          showNotesField={redesNotasColumnVisible}
          onSave={(n) => {
            setErr(null);
            const doc = cloneDoc(row.doc);
            const list = [...(doc.socialNetworks ?? [])];
            list[netIndex] = n;
            doc.socialNetworks = list;
            const ts = new Date().toISOString();
            onPersist({
              apply: (all) =>
                all.map((x) => (x.slug === row.slug ? { ...x, doc, updatedAt: ts } : x)),
              run: async () => saveSocialAccountStructuredAction({ slug: row.slug, doc }),
            });
          }}
          onCancel={onClose}
        />
        <div className="mt-4 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={() => {
              if (!window.confirm("¿Eliminar esta red del documento?")) return;
              setErr(null);
              const doc = cloneDoc(row.doc);
              const list = [...(doc.socialNetworks ?? [])];
              list.splice(netIndex, 1);
              doc.socialNetworks = list.length ? list : undefined;
              const ts = new Date().toISOString();
              onPersist({
                apply: (all) =>
                  all.map((x) => (x.slug === row.slug ? { ...x, doc, updatedAt: ts } : x)),
                run: async () => saveSocialAccountStructuredAction({ slug: row.slug, doc }),
              });
            }}
            className="inline-flex min-h-[36px] items-center justify-center gap-2 rounded-lg border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
          >
            Eliminar red
          </button>
        </div>
      </ModalBackdrop>
    );
  }

  if (target.kind === "teamAdd") {
    return (
      <TeamAddModal
        rows={rows}
        initialSlug={target.slug ?? ""}
        busy={false}
        err={err}
        onClose={onClose}
        onSubmit={(slug, member) => {
          setErr(null);
          const r = rowBySlug(slug);
          if (!r) {
            setErr("Elegí una cuenta");
            return;
          }
          const doc = cloneDoc(r.doc);
          const list = [...(doc.team ?? []), member];
          doc.team = list;
          const ts = new Date().toISOString();
          onPersist({
            apply: (all) =>
              all.map((x) => (x.slug === r.slug ? { ...x, doc, updatedAt: ts } : x)),
            run: async () => saveSocialAccountStructuredAction({ slug: r.slug, doc }),
          });
        }}
      />
    );
  }

  if (target.kind === "teamEdit") {
    const { row, teamIndex } = target;
    const list = row.doc.team ?? [];
    const current = list[teamIndex];
    if (!current) {
      onClose();
      return null;
    }
    return (
      <ModalBackdrop title="Editar contacto" onClose={onClose}>
        {err ? <p className="mb-3 text-sm text-red-600 dark:text-red-400">{err}</p> : null}
        <InlineEditTeam
          member={current}
          pending={false}
          formLocked={false}
          onSave={(m) => {
            setErr(null);
            const doc = cloneDoc(row.doc);
            const next = [...(doc.team ?? [])];
            next[teamIndex] = m;
            doc.team = next;
            const ts = new Date().toISOString();
            onPersist({
              apply: (all) =>
                all.map((x) => (x.slug === row.slug ? { ...x, doc, updatedAt: ts } : x)),
              run: async () => saveSocialAccountStructuredAction({ slug: row.slug, doc }),
            });
          }}
          onCancel={onClose}
        />
        <div className="mt-4 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={() => {
              if (!window.confirm("¿Eliminar este contacto?")) return;
              setErr(null);
              const doc = cloneDoc(row.doc);
              const next = [...(doc.team ?? [])];
              next.splice(teamIndex, 1);
              doc.team = next.length ? next : undefined;
              const ts = new Date().toISOString();
              onPersist({
                apply: (all) =>
                  all.map((x) => (x.slug === row.slug ? { ...x, doc, updatedAt: ts } : x)),
                run: async () => saveSocialAccountStructuredAction({ slug: row.slug, doc }),
              });
            }}
            className="inline-flex min-h-[36px] items-center justify-center gap-2 rounded-lg border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
          >
            Eliminar contacto
          </button>
        </div>
      </ModalBackdrop>
    );
  }

  if (target.kind === "contactAdd") {
    return (
      <ContactAddModal
        rows={rows}
        initialSlug={target.slug ?? ""}
        busy={false}
        err={err}
        onClose={onClose}
        onSubmit={(slug, c) => {
          setErr(null);
          const r = rowBySlug(slug);
          if (!r) {
            setErr("Elegí una cuenta");
            return;
          }
          const doc = cloneDoc(r.doc);
          const list = [...(doc.contacts ?? []), c];
          doc.contacts = list;
          const ts = new Date().toISOString();
          onPersist({
            apply: (all) =>
              all.map((x) => (x.slug === r.slug ? { ...x, doc, updatedAt: ts } : x)),
            run: async () => saveSocialAccountStructuredAction({ slug: r.slug, doc }),
          });
        }}
      />
    );
  }

  if (target.kind === "contactEdit") {
    const { row, contactIndex } = target;
    const list = row.doc.contacts ?? [];
    const current = list[contactIndex];
    if (!current) {
      onClose();
      return null;
    }
    return (
      <ModalBackdrop title="Editar terminología" onClose={onClose}>
        {err ? <p className="mb-3 text-sm text-red-600 dark:text-red-400">{err}</p> : null}
        <InlineEditContact
          contact={current}
          pending={false}
          formLocked={false}
          onSave={(c) => {
            setErr(null);
            const doc = cloneDoc(row.doc);
            const next = [...(doc.contacts ?? [])];
            next[contactIndex] = c;
            doc.contacts = next;
            const ts = new Date().toISOString();
            onPersist({
              apply: (all) =>
                all.map((x) => (x.slug === row.slug ? { ...x, doc, updatedAt: ts } : x)),
              run: async () => saveSocialAccountStructuredAction({ slug: row.slug, doc }),
            });
          }}
          onCancel={onClose}
        />
        <div className="mt-4 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={() => {
              if (!window.confirm("¿Eliminar este bloque de terminología?")) return;
              setErr(null);
              const doc = cloneDoc(row.doc);
              const next = [...(doc.contacts ?? [])];
              next.splice(contactIndex, 1);
              doc.contacts = next.length ? next : undefined;
              const ts = new Date().toISOString();
              onPersist({
                apply: (all) =>
                  all.map((x) => (x.slug === row.slug ? { ...x, doc, updatedAt: ts } : x)),
                run: async () => saveSocialAccountStructuredAction({ slug: row.slug, doc }),
              });
            }}
            className="inline-flex min-h-[36px] items-center justify-center gap-2 rounded-lg border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
          >
            Eliminar bloque
          </button>
        </div>
      </ModalBackdrop>
    );
  }

  if (target.kind === "highlightAdd") {
    return (
      <HighlightLabelsBulkModal
        key={`hl-add-${target.slug ?? "all"}`}
        rows={rows}
        fixedRow={null}
        initialSlug={target.slug ?? ""}
        busy={false}
        err={err}
        onClose={onClose}
        onSubmit={(slug, highlights) => {
          setErr(null);
          const r = rowBySlug(slug);
          if (!r) {
            setErr("Elegí una cuenta");
            return;
          }
          const doc = cloneDoc(r.doc);
          doc.highlights = highlights;
          const ts = new Date().toISOString();
          onPersist({
            apply: (all) =>
              all.map((x) => (x.slug === r.slug ? { ...x, doc, updatedAt: ts } : x)),
            run: async () => saveSocialAccountStructuredAction({ slug: r.slug, doc }),
          });
        }}
      />
    );
  }

  if (target.kind === "highlightBulk") {
    const { row } = target;
    return (
      <HighlightLabelsBulkModal
        key={`hl-bulk-${row.id}`}
        rows={rows}
        fixedRow={row}
        initialSlug={row.slug}
        busy={false}
        err={err}
        onClose={onClose}
        onSubmit={(_slug, highlights) => {
          setErr(null);
          const doc = cloneDoc(row.doc);
          doc.highlights = highlights;
          const ts = new Date().toISOString();
          onPersist({
            apply: (all) =>
              all.map((x) => (x.slug === row.slug ? { ...x, doc, updatedAt: ts } : x)),
            run: async () => saveSocialAccountStructuredAction({ slug: row.slug, doc }),
          });
        }}
      />
    );
  }

  return null;
}

function CuentaEditModal({
  row,
  busy,
  err,
  onClose,
  onSubmit,
}: {
  row: SerializedAccountTableRow;
  busy: boolean;
  err: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    email: string;
    enabledPlatforms: SocialNetwork["platform"][];
  }) => void;
}) {
  const [name, setName] = useState(row.name);
  const [email, setEmail] = useState(row.doc.email ?? "");
  const [platformOn, setPlatformOn] = useState<Record<SocialNetwork["platform"], boolean>>(() => {
    const s = new Set((row.doc.socialNetworks ?? []).map((n) => n.platform));
    return {
      INSTAGRAM: s.has("INSTAGRAM"),
      FACEBOOK: s.has("FACEBOOK"),
      X: s.has("X"),
      TIKTOK: s.has("TIKTOK"),
    };
  });

  const togglePlatform = (p: SocialNetwork["platform"]) => {
    setPlatformOn((prev) => ({ ...prev, [p]: !prev[p] }));
  };

  const handleSave = () => {
    const enabledPlatforms = PLATFORM_TABLA_ORDER.filter((p) => platformOn[p]);
    void onSubmit({ name, email, enabledPlatforms });
  };

  return (
    <ModalBackdrop title="Editar cuenta" onClose={onClose} closeDisabled={busy}>
      {err ? <p className="mb-3 text-sm text-red-600 dark:text-red-400">{err}</p> : null}
      <div className="space-y-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">Nombre (listado)</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--accent)]/40 disabled:opacity-50"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">Correo (documento)</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--accent)]/40 disabled:opacity-50"
            placeholder="contacto@…"
          />
        </div>

        <fieldset className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--sidebar)]/20 p-3">
          <legend className="px-1 text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">
            Redes disponibles
          </legend>
          <p className="text-xs text-[var(--muted)]">
            Definí en qué plataformas está la cuenta (aparecen como badges en la tabla). Podés agregar credenciales después con “+ Red”.
          </p>
          <div className="flex flex-wrap gap-2">
            {CUENTA_PLATFORM_OPTIONS.map((p) => (
              <label
                key={p.id}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-medium transition ${
                  platformOn[p.id]
                    ? "bg-[var(--accent)]/10 text-[var(--accent)]"
                    : "bg-[var(--background)]/60 text-[var(--muted)]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={platformOn[p.id]}
                  onChange={() => togglePlatform(p.id)}
                  disabled={busy}
                  className="size-4 rounded border-[var(--border)] accent-[var(--accent)] disabled:opacity-50"
                />
                <span>
                  {p.label} <span className="text-xs opacity-80">({p.short})</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-medium text-[var(--muted)] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSave}
            className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-50"
          >
            <PendingLabel pending={busy} idle="Guardar" busyLabel="Guardando…" variant="primary" />
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}

function NetworkAddModal({
  rows,
  initialSlug,
  busy,
  err,
  onClose,
  onSubmit,
  showNotesField,
}: {
  rows: SerializedAccountTableRow[];
  initialSlug: string;
  busy: boolean;
  err: string | null;
  onClose: () => void;
  onSubmit: (slug: string, net: SocialNetwork) => void;
  showNotesField: boolean;
}) {
  const [slug, setSlug] = useState(initialSlug);
  return (
    <ModalBackdrop title="Agregar red" onClose={onClose} closeDisabled={busy}>
      {err ? <p className="mb-3 text-sm text-red-600 dark:text-red-400">{err}</p> : null}
      <AccountSelect rows={rows} value={slug} onChange={setSlug} disabled={busy} />
      <InlineEditNetwork
        network={emptyNetwork()}
        pending={busy}
        showNotesField={showNotesField}
        onSave={(n) => onSubmit(slug, n)}
        onCancel={onClose}
      />
    </ModalBackdrop>
  );
}

function TeamAddModal({
  rows,
  initialSlug,
  busy,
  err,
  onClose,
  onSubmit,
}: {
  rows: SerializedAccountTableRow[];
  initialSlug: string;
  busy: boolean;
  err: string | null;
  onClose: () => void;
  onSubmit: (slug: string, member: TeamMember) => void;
}) {
  const [slug, setSlug] = useState(initialSlug);
  const empty = useMemo(
    () => ({ role: "", name: "", email: undefined as string | undefined, phone: undefined as string | undefined }),
    [],
  );
  return (
    <ModalBackdrop title="Agregar contacto" onClose={onClose} closeDisabled={busy}>
      {err ? <p className="mb-3 text-sm text-red-600 dark:text-red-400">{err}</p> : null}
      <AccountSelect rows={rows} value={slug} onChange={setSlug} disabled={busy} />
      <InlineEditTeam
        member={empty}
        pending={busy}
        onSave={(m) => onSubmit(slug, m)}
        onCancel={onClose}
      />
    </ModalBackdrop>
  );
}

function ContactAddModal({
  rows,
  initialSlug,
  busy,
  err,
  onClose,
  onSubmit,
}: {
  rows: SerializedAccountTableRow[];
  initialSlug: string;
  busy: boolean;
  err: string | null;
  onClose: () => void;
  onSubmit: (slug: string, c: SocialAccountContact) => void;
}) {
  const [slug, setSlug] = useState(initialSlug);
  const empty = useMemo(() => ({}), []);
  return (
    <ModalBackdrop title="Agregar bloque de terminología" onClose={onClose} closeDisabled={busy}>
      {err ? <p className="mb-3 text-sm text-red-600 dark:text-red-400">{err}</p> : null}
      <AccountSelect rows={rows} value={slug} onChange={setSlug} disabled={busy} />
      <InlineEditContact
        contact={empty}
        pending={busy}
        onSave={(c) => onSubmit(slug, c)}
        onCancel={onClose}
      />
    </ModalBackdrop>
  );
}

