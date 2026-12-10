"use client";

import { useRouter } from "next/navigation";
import {
  startTransition,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { PageHeader } from "@/components/page-header";
import { PendingLink } from "@/components/pending-link";
import { IconEdit, IconPlus } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { revealSocialAccountPasswordsAction } from "@/app/actions/social-account-docs";
import type { PrefsState } from "@/lib/accounts-tabla-column-prefs";
import { passwordVaultKey } from "@/lib/social-account-doc/client-doc";
import { ColumnsMenu, type PasswordVault } from "./accounts-tabla-cells";
import {
  AccountsTablaModals,
  type TablaEditTarget,
  type TablaPersistContext,
  type TablaPersistPayload,
  type TablaPersistRunResult,
} from "./accounts-tabla-edit-modals";
import { useAccountsTablaColumnPrefs, type TablaTableId } from "./accounts-tabla-prefs";
import {
  AreasSection,
  ContactosSection,
  DatosSection,
  RedesSection,
  TerminologiasSection,
  type SectionProps,
} from "./accounts-tabla-sections";
import type { SerializedAccountTableRow } from "./accounts-tabla-types";

export type { SerializedAccountTableRow } from "./accounts-tabla-types";

type TabId = "redes" | "contactos" | "datos" | "terminologias" | "areas";

type TabDef = {
  id: TabId;
  label: string;
  count: number;
  /** Tabla de preferencias de columnas que le corresponde. */
  tableId: TablaTableId;
  visible: boolean;
  add?: { long: string; target: (slug?: string) => TablaEditTarget };
};

export function AccountsDataTableClient({
  rows,
  isAdmin,
  initialColumnPrefs,
  single = false,
}: {
  rows: SerializedAccountTableRow[];
  /** Quien tiene `accounts.manage_docs`: modo edición y diálogos. El resto: lectura + contraseñas. */
  isAdmin: boolean;
  /** Preferencias guardadas en servidor (por usuario); si es `null`, se usa localStorage. */
  initialColumnPrefs?: PrefsState | null;
  /** Ficha de una sola cuenta (`/accounts/tabla/[id]`). */
  single?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const tabsId = useId();
  const persistSeq = useRef(0);
  /** Los guardados corren de a uno, cada uno con la última versión que confirmó el servidor. */
  const persistChain = useRef<Promise<unknown>>(Promise.resolve());
  const [versions] = useState(() => new Map(rows.map((r) => [r.slug, r.updatedAt])));
  const { isVisible, setVisible, editMode, setEditMode } = useAccountsTablaColumnPrefs({
    initialFromServer: initialColumnPrefs,
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [editTarget, setEditTarget] = useState<TablaEditTarget | null>(null);
  const [localRows, setLocalRows] = useState(rows);
  const [persistError, setPersistError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("redes");

  useEffect(() => {
    setLocalRows(rows);
    /* Nunca retroceder: una recarga vieja no pisa una versión ya confirmada. */
    for (const r of rows) {
      const known = versions.get(r.slug);
      if (!known || r.updatedAt > known) versions.set(r.slug, r.updatedAt);
    }
  }, [rows, versions]);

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
      const ctx: TablaPersistContext = {
        versionOf: (slug) => versions.get(slug) ?? "",
        setVersion: (slug, updatedAt) => {
          versions.set(slug, updatedAt);
        },
      };
      const job: Promise<TablaPersistRunResult> = persistChain.current
        .then(() => payload.run(ctx))
        .catch(() => ({ error: "No se pudo guardar. Probá de nuevo." }));
      persistChain.current = job;
      void (async () => {
        const result = await job;
        if (seq !== persistSeq.current) {
          startTransition(() => router.refresh());
          return;
        }
        if ("error" in result) {
          if (result.conflict) {
            setLocalRows(snapshot);
            setPersistError(result.error);
            startTransition(() => router.refresh());
          } else if (result.resync) {
            setPersistError(result.error);
            startTransition(() => router.refresh());
          } else {
            setLocalRows(snapshot);
            setPersistError(result.error);
          }
          return;
        }
        const saved = result.saved;
        if (saved) {
          setLocalRows((prev) =>
            prev.map((r) => (r.slug === saved.slug ? { ...r, doc: saved.doc, updatedAt: saved.updatedAt } : r)),
          );
        }
        startTransition(() => router.refresh());
      })();
    },
    [router, versions],
  );

  /** Contraseñas pedidas al servidor en esta pestaña (nunca vienen con la tabla). */
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const reveal = useCallback<PasswordVault["reveal"]>(
    async (items, reason) => {
      try {
        const res = await revealSocialAccountPasswordsAction({ items, reason });
        if ("error" in res) {
          toast.error(res.error);
          return null;
        }
        setRevealed((prev) => ({ ...prev, ...res.passwords }));
        if (res.missing > 0) {
          toast.error(
            res.missing === 1
              ? "No se pudo leer una contraseña. Recargá la página."
              : `No se pudieron leer ${res.missing} contraseñas. Recargá la página.`,
          );
        }
        return res.passwords;
      } catch {
        toast.error("No se pudo pedir la contraseña. Probá de nuevo.");
        return null;
      }
    },
    [toast],
  );
  const passwordVault: PasswordVault = { revealed, reveal };

  const toggleShowPasswords = () => {
    if (showPasswords) {
      setShowPasswords(false);
      setRevealed({});
      return;
    }
    setShowPasswords(true);
    const items = localRows.flatMap((r) =>
      (r.doc.socialNetworks ?? []).flatMap((n) =>
        n.passwordRef && !n.newPassword && !(passwordVaultKey(r.id, n.passwordRef) in revealed)
          ? [{ accountId: r.id, passwordRef: n.passwordRef }]
          : [],
      ),
    );
    if (items.length > 0) void reveal(items, "ver");
  };

  const closeDialog = useCallback(() => setEditTarget(null), []);

  useEffect(() => {
    if (!isAdmin && editMode) setEditMode(false);
  }, [isAdmin, editMode, setEditMode]);

  const showEdit = isAdmin && editMode;

  /** Mismo color para todas las filas de un área (slug), estable entre recargas. */
  const areaIndexBySlug = useMemo(() => {
    const slugs = [...new Set(localRows.map((r) => r.slug))].sort();
    const m = new Map<string, number>();
    slugs.forEach((s, i) => m.set(s, i));
    return m;
  }, [localRows]);

  const counts = useMemo(() => {
    let redes = 0;
    let contactos = 0;
    let datos = 0;
    let terminologias = 0;
    for (const r of localRows) {
      redes += (r.doc.socialNetworks ?? []).length;
      contactos += (r.doc.team ?? []).length;
      terminologias += (r.doc.contacts ?? []).length;
      datos += (r.doc.highlights ?? []).filter((h) => String(h.label ?? "").trim().length > 0).length;
    }
    return { redes, contactos, datos, terminologias };
  }, [localRows]);

  /** Secciones sin datos: ocultas para quien no edita. */
  const tabs: TabDef[] = [
    {
      id: "redes",
      label: "Redes y credenciales",
      count: counts.redes,
      tableId: "redes",
      visible: isAdmin || counts.redes > 0,
      add: { long: "Agregar red", target: (slug) => ({ kind: "networkAdd", slug }) },
    },
    {
      id: "contactos",
      label: "Contactos",
      count: counts.contactos,
      tableId: "equipo",
      visible: isAdmin || counts.contactos > 0,
      add: { long: "Agregar contacto", target: (slug) => ({ kind: "teamAdd", slug }) },
    },
    {
      id: "datos",
      label: "Datos clave",
      count: counts.datos,
      tableId: "datos",
      visible: isAdmin || counts.datos > 0,
      add: { long: "Agregar etiquetas", target: (slug) => ({ kind: "highlightAdd", slug }) },
    },
    {
      id: "terminologias",
      label: "Terminologías",
      count: counts.terminologias,
      tableId: "contactos",
      visible: isAdmin || counts.terminologias > 0,
      add: { long: "Agregar bloque", target: (slug) => ({ kind: "contactAdd", slug }) },
    },
    { id: "areas", label: "Áreas", count: localRows.length, tableId: "cuentas", visible: true },
  ];
  const visibleTabs = tabs.filter((t) => t.visible);
  const current = visibleTabs.find((t) => t.id === activeTab) ?? visibleTabs[0];

  /** En la ficha de una cuenta, las altas ya vienen con esa cuenta elegida. */
  const presetSlug = single ? localRows[0]?.slug : undefined;

  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const index = visibleTabs.findIndex((t) => t.id === current.id);
    const next =
      visibleTabs[
        (index + (event.key === "ArrowRight" ? 1 : visibleTabs.length - 1)) % visibleTabs.length
      ];
    event.preventDefault();
    setActiveTab(next.id);
    document.getElementById(`${tabsId}-tab-${next.id}`)?.focus();
  };

  const emptyAction =
    isAdmin && current.add && localRows.length > 0 ? (
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => {
          setEditMode(true);
          setEditTarget(current.add!.target(presetSlug));
        }}
      >
        <IconPlus />
        {current.add.long}
      </button>
    ) : undefined;

  const sectionProps: SectionProps = {
    rows: localRows,
    single,
    areaIndexBySlug,
    isVisible,
    showEdit,
    onEdit: setEditTarget,
    emptyAction,
  };

  const title = single ? (localRows[0]?.name ?? "Cuenta") : "Cuentas: tabla";

  return (
    <div className="min-w-0 space-y-3">
      <PageHeader
        title={title}
        backHref="/accounts"
        actions={
          <>
            {single ? (
              <PendingLink href="/accounts/tabla" prefetch className="btn btn-secondary">
                <ShortLabel long="Todas las cuentas" short="Todas" />
              </PendingLink>
            ) : null}
            <button
              type="button"
              role="switch"
              aria-checked={showPasswords}
              onClick={toggleShowPasswords}
              className="btn btn-ghost gap-2"
            >
              <span
                aria-hidden
                className={`relative inline-block h-[18px] w-8 shrink-0 rounded-full transition-colors ${
                  showPasswords ? "bg-[var(--accent)]" : "bg-[var(--border)]"
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 size-3.5 rounded-full bg-[var(--card)] transition-transform ${
                    showPasswords ? "translate-x-3.5" : ""
                  }`}
                />
              </span>
              <ShortLabel long="Mostrar contraseñas" short="Contraseñas" />
            </button>
            {isAdmin ? (
              <button
                type="button"
                aria-pressed={editMode}
                onClick={() => {
                  setEditMode(!editMode);
                  setEditTarget(null);
                }}
                className={`btn btn-secondary ${
                  editMode ? "border-[var(--accent)] bg-[var(--accent-bg)] text-[var(--accent-text)]" : ""
                }`}
              >
                <IconEdit />
                Editar
              </button>
            ) : null}
          </>
        }
      />

      {isAdmin ? (
        <AccountsTablaModals
          target={editTarget}
          rows={localRows}
          onClose={closeDialog}
          onPersist={handlePersist}
        />
      ) : null}

      {persistError ? (
        <div className="banner banner-danger items-center" role="alert">
          <p className="min-w-0 flex-1">{persistError}</p>
          <button type="button" onClick={() => setPersistError(null)} className="btn btn-ghost btn-sm shrink-0">
            Cerrar
          </button>
        </div>
      ) : null}

      {showEdit ? (
        <div className="banner banner-info items-center">
          <p className="min-w-0 flex-1">
            Estás editando. Cada fila tiene su botón «Editar» y los cambios se guardan al confirmar cada formulario.
          </p>
          <button type="button" onClick={() => setEditMode(false)} className="btn btn-ghost btn-sm shrink-0">
            Terminar
          </button>
        </div>
      ) : null}

      <div className="tabs" role="tablist" aria-label="Secciones" onKeyDown={onTabKey}>
        {visibleTabs.map((t) => {
          const selected = t.id === current.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${tabsId}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${tabsId}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(t.id)}
              className="tab"
            >
              {t.label}
              <span className="count">{t.count}</span>
            </button>
          );
        })}
      </div>

      <div
        id={`${tabsId}-panel`}
        role="tabpanel"
        aria-labelledby={`${tabsId}-tab-${current.id}`}
        className="space-y-3"
      >
        <div className="flex flex-wrap items-center justify-end gap-2">
          {showEdit && current.add && localRows.length > 0 ? (
            <button
              type="button"
              onClick={() => setEditTarget(current.add!.target(presetSlug))}
              className="btn btn-primary mr-auto"
            >
              <IconPlus />
              {current.add.long}
            </button>
          ) : null}
          <ColumnsMenu key={current.tableId} tableId={current.tableId} isVisible={isVisible} setVisible={setVisible} />
        </div>

        {current.id === "redes" ? <RedesSection {...sectionProps} showPasswords={showPasswords} passwords={passwordVault} /> : null}
        {current.id === "contactos" ? <ContactosSection {...sectionProps} /> : null}
        {current.id === "datos" ? <DatosSection {...sectionProps} /> : null}
        {current.id === "terminologias" ? <TerminologiasSection {...sectionProps} /> : null}
        {current.id === "areas" ? <AreasSection {...sectionProps} /> : null}
      </div>
    </div>
  );
}
