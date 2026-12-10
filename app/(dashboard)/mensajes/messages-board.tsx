"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { listOlderSentMessagesAction, markMessagesSentAction, messagesFingerprintAction } from "@/app/actions/messages";
import { PendingLabel } from "@/components/button-spinner";
import { DatePicker } from "@/components/datetime-pickers";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { IconCalendar, IconChevronDown, IconChevronRight, IconPlus, IconSettings, IconUser, IconX } from "@/components/ui/icons";
import { SearchInput } from "@/components/ui/search-input";
import { useToast } from "@/components/ui/toast";
import type { BoardRow, MessageUser } from "@/lib/messages/board-row";
import {
  areaCopySelection,
  DEFAULT_BOARD_FILTERS,
  messageCaseState,
  parseBoardFilters,
  RECENT_SENT_DAYS,
  rowMatchesBoardFilters,
  type BoardFilters,
  type BoardView,
} from "@/lib/messages/case-state";
import { areaPendingCounts } from "@/lib/messages/unanswered";
import { buildAreaWhatsappText, type MessagePlatform } from "@/lib/messages/workflow";
import { InlineMessageForm, platformLabels, type MessageAccount } from "./inline-message-form";
import { MessageAreaList, MessageAreaSelect } from "./message-area-filter";
import { MessageCard } from "./message-card";
import { MessageCopyButton } from "./message-copy-button";

export type { BoardRow } from "@/lib/messages/board-row";

/** Cada cuánto se pregunta si hay algo nuevo mientras la pestaña está a la vista. */
const AUTO_REFRESH_MS = 120_000;
const FILTERS_KEY = "mensajes:filtros:v1";

const VIEW_TABS: { view: BoardView; label: string }[] = [
  { view: "pending", label: "Pendientes" },
  { view: "sent", label: "Enviadas" },
  { view: "all", label: "Todas" },
];

/**
 * Un diálogo abierto o un botón esperando al servidor (envío, guardado): no se actualiza en el medio.
 * Se ignora lo que está oculto: el menú del celular queda montado como diálogo aunque esté cerrado.
 */
function boardBusy() {
  return Array.from(document.querySelectorAll('[aria-modal="true"], [aria-busy="true"]'))
    .some((element) => !element.closest('[aria-hidden="true"], [inert]'));
}

function searchable(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("es");
}

function byNewest(a: BoardRow, b: BoardRow) {
  return b.createdAt.localeCompare(a.createdAt) || b.caseNumber - a.caseNumber;
}

function pendingSummary(unanswered: number, ready: number) {
  const total = unanswered + ready;
  if (total === 0) return "Sin consultas pendientes";
  const parts = [];
  if (unanswered) parts.push(unanswered === 1 ? "1 sin respuesta" : `${unanswered} sin respuesta`);
  if (ready) parts.push(ready === 1 ? "1 lista sin enviar" : `${ready} listas sin enviar`);
  return `${total === 1 ? "1 pendiente" : `${total} pendientes`}: ${parts.join(", ")}`;
}

type HistoryState = { key: string; last: number | null; done: boolean };

export function MessagesBoard({ accounts, rows, people, currentUserId, fingerprint, openMessageId, canDelete = false, canConnectMeta = false }: {
  accounts: MessageAccount[];
  rows: BoardRow[];
  people: MessageUser[];
  currentUserId: string;
  fingerprint: string;
  openMessageId?: string;
  canDelete?: boolean;
  canConnectMeta?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [filters, setFilters] = useState<BoardFilters>(DEFAULT_BOARD_FILTERS);
  const [showDates, setShowDates] = useState(false);
  const [addingAccountId, setAddingAccountId] = useState<string | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const [highlightedId, setHighlightedId] = useState<string | null>(openMessageId ?? null);
  const [olderRows, setOlderRows] = useState<BoardRow[]>([]);
  const [history, setHistory] = useState<HistoryState>({ key: "", last: null, done: false });
  const [historyError, setHistoryError] = useState("");
  const [loadingHistory, startHistory] = useTransition();
  const [deriving, startDeriving] = useTransition();
  const scrolledToId = useRef<string | null>(null);
  const fingerprintRef = useRef(fingerprint);
  useEffect(() => { fingerprintRef.current = fingerprint; }, [fingerprint]);

  // La última elección de filtros queda guardada en este navegador. Un caso pedido con `?abrir=` se muestra aunque no sea pendiente.
  useEffect(() => {
    let stored = DEFAULT_BOARD_FILTERS;
    try { stored = parseBoardFilters(window.localStorage.getItem(FILTERS_KEY)); } catch { /* sin almacenamiento: queda el valor por defecto */ }
    const opened = openMessageId ? rows.find((row) => row.id === openMessageId) : undefined;
    if (opened && !rowMatchesBoardFilters(opened, stored, currentUserId)) stored = { ...DEFAULT_BOARD_FILTERS, view: "all" };
    setFilters(stored);
    if (stored.from || stored.to) setShowDates(true);
    // Solo al montar: después manda lo que elija la persona.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateFilters = useCallback((patch: Partial<BoardFilters>) => {
    setFilters((current) => {
      const next = { ...current, ...patch };
      try { window.localStorage.setItem(FILTERS_KEY, JSON.stringify(next)); } catch { /* sin almacenamiento: no se recuerda */ }
      return next;
    });
  }, []);

  useEffect(() => {
    if (openMessageId) document.getElementById(`mensaje-${openMessageId}`)?.scrollIntoView({ block: "center" });
  }, [openMessageId]);
  // Una sola vez por mensaje, cuando su tarjeta ya está: la actualización automática no tiene que mover la pantalla.
  useEffect(() => {
    if (!highlightedId || scrolledToId.current === highlightedId) return;
    const card = document.getElementById(`mensaje-${highlightedId}`);
    if (!card) return;
    card.scrollIntoView({ block: "center", behavior: "smooth" });
    scrolledToId.current = highlightedId;
  }, [highlightedId, rows, filters]);
  // Lo nuevo de Instagram y Facebook aparece sin recargar: al volver a la pestaña y cada 2 minutos mientras se ve.
  // Primero se pregunta algo liviano (la huella de la bandeja); solo si cambió se recarga la página.
  useEffect(() => {
    let timer: number | undefined;
    let checking = false;
    const check = async () => {
      if (checking || boardBusy()) return;
      checking = true;
      try {
        const result = await messagesFingerprintAction();
        if ("fingerprint" in result && result.fingerprint !== fingerprintRef.current && !boardBusy()) router.refresh();
      } catch { /* sin conexión: se vuelve a intentar en la próxima vuelta */ } finally { checking = false; }
    };
    const start = () => { window.clearInterval(timer); timer = window.setInterval(() => { void check(); }, AUTO_REFRESH_MS); };
    const onVisibility = () => {
      if (document.visibilityState === "visible") { void check(); start(); }
      else window.clearInterval(timer);
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [router]);

  // Lo del servidor manda; las enviadas anteriores pedidas aparte se suman sin repetir.
  const allRows = useMemo(() => {
    const ids = new Set(rows.map((row) => row.id));
    const merged = [...rows, ...olderRows.filter((row) => !ids.has(row.id))];
    return olderRows.length ? merged.sort(byNewest) : merged;
  }, [rows, olderRows]);

  const byAccount = useMemo(() => {
    const grouped = new Map<string, BoardRow[]>();
    for (const account of accounts) grouped.set(account.id, []);
    for (const row of allRows) grouped.get(row.accountId)?.push(row);
    return grouped;
  }, [accounts, allRows]);
  const pendingCounts = useMemo(() => areaPendingCounts(accounts, rows), [accounts, rows]);
  const stateTotals = useMemo(() => {
    let unanswered = 0;
    let ready = 0;
    for (const row of rows) {
      const state = messageCaseState(row);
      if (state === "unanswered") unanswered += 1;
      else if (state === "ready") ready += 1;
    }
    return { unanswered, ready };
  }, [rows]);
  const needle = searchable(deferredQuery.trim());
  const visible = accounts.filter((account) => !selectedAccountId || account.id === selectedAccountId).map((account) => {
    const all = byAccount.get(account.id) ?? [];
    const inView = all.filter((row) => rowMatchesBoardFilters(row, filters, currentUserId));
    const matched = !needle || searchable(account.name).includes(needle) ? inView : inView.filter((row) => searchable(`M-${row.caseNumber} ${row.originalMessage} ${row.socialUsername} ${row.createdByName ?? ""} ${row.createdByEmail ?? ""} ${row.replyText ?? ""} ${platformLabels[row.platform as MessagePlatform] ?? row.platform}`).includes(needle));
    return { account, all, matched };
  }).filter(({ account, matched }) => !needle || matched.length > 0 || searchable(account.name).includes(needle));
  const shownCount = visible.reduce((sum, { matched }) => sum + matched.length, 0);
  const filtered = filters.view !== "pending" || filters.mine || Boolean(filters.from || filters.to);

  function setAreaOpen(accountId: string, open: boolean) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (open) next.delete(accountId); else next.add(accountId);
      return next;
    });
  }

  function derive(account: MessageAccount, ids: string[]) {
    startDeriving(async () => {
      try {
        const result = await markMessagesSentAction(ids, account.slug);
        if ("error" in result) toast.error(`Se copiaron, pero no se marcaron como derivadas: ${result.error}`);
        else toast.success(ids.length === 1 ? "1 consulta marcada como derivada" : `${ids.length} consultas marcadas como derivadas`);
      } catch {
        toast.error("Se copiaron, pero no se marcaron como derivadas. Revisá tu conexión.");
      }
    });
  }

  const historyKey = JSON.stringify([selectedAccountId, deferredQuery.trim(), filters.from, filters.to]);
  const currentHistory = history.key === historyKey ? history : { key: historyKey, last: null, done: false };

  function loadOlder() {
    setHistoryError("");
    const base = currentHistory;
    startHistory(async () => {
      try {
        const result = await listOlderSentMessagesAction({
          accountId: selectedAccountId,
          query: deferredQuery.trim(),
          from: filters.from || undefined,
          to: filters.to || undefined,
          beforeCaseNumber: base.last,
        });
        if ("error" in result) { setHistoryError(result.error); return; }
        setOlderRows((current) => {
          const known = new Set(current.map((row) => row.id));
          return [...current, ...result.rows.filter((row) => !known.has(row.id))];
        });
        const last = result.rows.at(-1)?.caseNumber ?? base.last;
        setHistory({ key: base.key, last, done: !result.hasMore });
        if (!result.rows.length) toast.success(deferredQuery.trim() ? "No hay enviadas anteriores con esa búsqueda" : "No hay más enviadas anteriores");
      } catch {
        setHistoryError("No pudimos traer las enviadas anteriores. Revisá tu conexión.");
      }
    });
  }

  const addingAccount = addingAccountId ? accounts.find((account) => account.id === addingAccountId) : undefined;
  const filterProps = { accounts, pendingByAccount: pendingCounts.byAccount, totalPending: pendingCounts.total, selected: selectedAccountId, onSelect: setSelectedAccountId };
  const datesActive = Boolean(filters.from || filters.to);

  return <div className="space-y-3 sm:space-y-4">
    <PageHeader
      title="Mensajes"
      description={pendingSummary(stateTotals.unanswered, stateTotals.ready)}
      actions={canConnectMeta ? <Link href="/mensajes/conexion" className="btn btn-secondary"><IconSettings /><span className="label-long">Conexión con Meta</span><span className="label-short">Meta</span></Link> : undefined}
    />

    <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:items-start lg:gap-5">
      <aside className="hidden lg:sticky lg:top-3 lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
        <MessageAreaList {...filterProps} />
      </aside>

      <div className="min-w-0 space-y-3">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] lg:grid-cols-1">
          <SearchInput value={query} onValueChange={setQuery} placeholder="Buscar por número, consulta, usuario o respuesta" aria-label="Buscar mensajes" />
          <MessageAreaSelect {...filterProps} className="lg:hidden" />
        </div>

        <div className="space-y-2">
          <div className="flex items-end gap-2">
            <div className="tabs min-w-0 flex-1" role="group" aria-label="Qué consultas ver">
              {VIEW_TABS.map(({ view, label }) => <button key={view} type="button" aria-pressed={filters.view === view}
                className={`tab ${filters.view === view ? "is-active" : ""}`} onClick={() => updateFilters({ view })}>
                {label}
                {view === "pending" && pendingCounts.total > 0 && <span className="count count-alert tabular-nums">{pendingCounts.total}</span>}
              </button>)}
            </div>
            <div className="flex shrink-0 items-center gap-1.5 pb-1">
              <button type="button" aria-pressed={filters.mine} title="Solo los casos asignados a vos" onClick={() => updateFilters({ mine: !filters.mine })}
                className={`btn btn-secondary btn-sm ${filters.mine ? "border-[var(--accent)] bg-[var(--accent-bg)] text-[var(--accent-text)]" : ""}`}>
                <IconUser /><span className="max-sm:sr-only">Mías</span>
              </button>
              <button type="button" aria-pressed={showDates || datesActive} aria-controls="mensajes-fechas" onClick={() => setShowDates((open) => !open)}
                className={`btn btn-secondary btn-sm ${datesActive ? "border-[var(--accent)] bg-[var(--accent-bg)] text-[var(--accent-text)]" : ""}`}>
                <IconCalendar /><span className="max-sm:sr-only">Fechas</span>
              </button>
            </div>
          </div>
          {(showDates || datesActive) && <div id="mensajes-fechas" className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-[var(--muted)]">Llegaron</span>
            <div className="w-[9.5rem]"><DatePicker compact value={filters.from} onChange={(from: string) => updateFilters(filters.to && from > filters.to ? { from, to: from } : { from })} placeholder="Desde" aria-label="Desde" /></div>
            <div className="w-[9.5rem]"><DatePicker compact value={filters.to} onChange={(to: string) => updateFilters(filters.from && to < filters.from ? { to, from: to } : { to })} placeholder="Hasta" aria-label="Hasta" /></div>
            {datesActive && <button type="button" className="btn btn-ghost btn-sm" onClick={() => updateFilters({ from: "", to: "" })}><IconX /><span className="max-sm:sr-only">Quitar fechas</span></button>}
          </div>}
        </div>

        {visible.length && (shownCount > 0 || !filtered || needle) ? visible.map(({ account, all, matched }) => {
          const open = !collapsed.has(account.id);
          const pending = pendingCounts.byAccount.get(account.id) ?? 0;
          const { fresh, derived } = areaCopySelection(all);
          const copyRows = fresh.length ? fresh : derived;
          const areaText = buildAreaWhatsappText(account.name, copyRows.map((row) => ({ number: row.caseNumber, message: row.originalMessage })));
          const bodyId = `area-${account.id}`;
          const emptyText = all.length === 0 ? "Todavía no hay mensajes en esta área. Usá \"Agregar\" para cargar el primero."
            : needle ? "No hay mensajes que coincidan con la búsqueda."
            : filters.view === "pending" && !filters.mine && !datesActive ? "Sin pendientes en esta área."
            : "No hay mensajes con estos filtros.";
          return <section key={account.id} className="card overflow-hidden" aria-label={account.name}>
            <div className={`flex items-center gap-1.5 py-1.5 pl-1.5 pr-2 sm:pr-3 ${open ? "border-b border-[var(--border-soft)]" : ""}`}>
              <h2 className="min-w-0 flex-1"><button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setAreaOpen(account.id, !open)}
                className="flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1.5 text-left hover:bg-[var(--muted-bg)]">
                <span className="shrink-0 text-[var(--muted)]">{open ? <IconChevronDown /> : <IconChevronRight />}</span>
                <span className="section-title min-w-0 truncate">{account.name}</span>
                <span className={`count shrink-0 tabular-nums ${pending > 0 ? "count-alert" : ""}`} title={pending === 1 ? "1 consulta pendiente" : `${pending} consultas pendientes`}>{pending}</span>
              </button></h2>
              {fresh.length > 0
                ? <MessageCopyButton text={areaText} label="Copiar pendientes" successLabel="Copiadas" small compact disabled={deriving}
                  onCopied={() => derive(account, fresh.map((row) => row.id))} />
                : derived.length > 0 && <MessageCopyButton text={areaText} label="Copiar derivadas" successLabel="Copiadas" small compact />}
              <button type="button" className="btn btn-secondary btn-sm shrink-0" aria-label={`Agregar mensaje en ${account.name}`} onClick={() => setAddingAccountId(account.id)}><IconPlus /><span className="max-sm:sr-only">Agregar</span></button>
            </div>
            <div id={bodyId} hidden={!open} className="divide-y divide-[var(--border-soft)]">
              {matched.length ? matched.map((row) => <MessageCard key={row.id} row={row} account={account} openInitially={row.id === openMessageId} canDelete={canDelete} people={people} currentUserId={currentUserId} />)
                : <p className="px-3 py-3 text-[13px] text-[var(--muted)] sm:px-4">{emptyText}</p>}
            </div>
          </section>;
        }) : <div className="card">
          {needle ? <EmptyState
            title="No hay mensajes que coincidan con la búsqueda"
            description={filters.view === "pending" ? "Buscaste solo entre las pendientes. Probá en Todas o con el número del caso (M-31)." : "Probá con el número del caso (M-31), el usuario o una palabra de la consulta."}
            action={filters.view === "pending"
              ? <button type="button" className="btn btn-secondary" onClick={() => updateFilters({ view: "all" })}>Buscar en todas</button>
              : <button type="button" className="btn btn-secondary" onClick={() => setQuery("")}>Limpiar búsqueda</button>}
          /> : <EmptyState
            title={filters.view === "pending" && !filters.mine && !datesActive ? "No hay consultas pendientes" : "No hay mensajes con estos filtros"}
            description={filters.mine ? "Mías muestra solo los casos asignados a vos." : "Cambiá la vista o las fechas para ver otros mensajes."}
            action={<button type="button" className="btn btn-secondary" onClick={() => updateFilters(DEFAULT_BOARD_FILTERS)}>Ver pendientes de todos</button>}
          />}
        </div>}

        {filters.view !== "pending" && <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[13px] text-[var(--muted)]">
          <p className="min-w-0">{currentHistory.done
            ? (deferredQuery.trim() ? "No hay más enviadas anteriores con esa búsqueda." : "Ya están todas las enviadas anteriores.")
            : `Las enviadas se muestran desde hace ${RECENT_SENT_DAYS} días.`}</p>
          {!currentHistory.done && <button type="button" className="btn btn-secondary btn-sm" disabled={loadingHistory} onClick={loadOlder}>
            <PendingLabel pending={loadingHistory} idle={deferredQuery.trim() ? "Buscar en anteriores" : "Ver anteriores"} busyLabel="Buscando…" variant="muted" />
          </button>}
          {historyError && <p role="alert" className="field-error w-full">{historyError}</p>}
        </div>}
      </div>
    </div>

    {addingAccount && <InlineMessageForm
      key={addingAccount.id}
      account={addingAccount}
      onCancel={() => setAddingAccountId(null)}
      onCreated={(id) => {
        // La acción revalida /mensajes: el caso nuevo llega sin otra recarga.
        setAddingAccountId(null); setQuery(""); setAreaOpen(addingAccount.id, true); setHighlightedId(id);
        if (filters.mine || filters.view === "sent") updateFilters({ view: "pending", mine: false });
      }}
    />}
  </div>;
}
