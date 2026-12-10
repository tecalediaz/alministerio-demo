"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { connectMetaPagesAction, setMetaPageAccountAction } from "@/app/actions/meta";
import { PendingLabel } from "@/components/button-spinner";
import { Select, type SelectOption } from "@/components/select";
import { btnPrimary, cardClass, inputClass, labelClass } from "@/lib/ui/styles";

export type ConnectionPage = { pageId: string; name: string; igUsername: string | null; accountId: string | null };
export type ConnectionAccount = { id: string; name: string };
type ConnectSummary = { connected: number; unmatched: number; subscribeErrors: string[]; instagramWarnings: string[] };

function connectedText(count: number): string {
  if (count === 0) return "Meta no devolvió Páginas para este token.";
  return count === 1 ? "Se conectó 1 Página." : `Se conectaron ${count} Páginas.`;
}

function unmatchedText(summary: ConnectSummary): string {
  if (summary.connected === 0) return "";
  if (summary.unmatched === 0) return "Todas quedaron asociadas a una cuenta.";
  return summary.unmatched === 1 ? "1 quedó sin asociar: elegí su cuenta abajo." : `${summary.unmatched} quedaron sin asociar: elegí su cuenta abajo.`;
}

function PageRow({ page, options }: { page: ConnectionPage; options: SelectOption[] }) {
  const [accountId, setAccountId] = useState(page.accountId ?? "");
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  function choose(next: string) {
    if (next === accountId) return;
    const previous = accountId;
    setAccountId(next);
    setError("");
    startSaving(async () => {
      try {
        const result = await setMetaPageAccountAction({ pageId: page.pageId, accountId: next || null });
        if ("error" in result) { setAccountId(previous); setError(result.error); }
      } catch {
        setAccountId(previous);
        setError("No pudimos guardar la asociación. Intentá de nuevo.");
      }
    });
  }

  return <tr className="border-t border-[var(--border)]">
    <td className="px-4 py-3 align-top sm:px-5">
      <p className="font-medium">{page.name}</p>
      {!accountId && <p className="mt-1 text-xs text-[var(--muted)]">Sus mensajes no entran hasta asociarla a una cuenta.</p>}
    </td>
    <td className="px-4 py-3 align-top">{page.igUsername ? `@${page.igUsername}` : <span className="text-[var(--muted)]">Sin Instagram</span>}</td>
    <td className="min-w-56 px-4 py-3 align-top sm:pr-5">
      <Select options={options} value={accountId} onChange={choose} aria-label={`Cuenta de ${page.name}`} pending={saving} size="sm" />
      {error && <p role="alert" className="mt-1 text-xs text-[var(--destructive)]">{error}</p>}
    </td>
  </tr>;
}

export function ConnectionPanel({ pages, accounts }: { pages: ConnectionPage[]; accounts: ConnectionAccount[] }) {
  const [connecting, startConnecting] = useTransition();
  const [summary, setSummary] = useState<ConnectSummary | null>(null);
  const [error, setError] = useState("");
  const options = useMemo<SelectOption[]>(
    () => [{ value: "", label: "Sin asociar" }, ...accounts.map((account) => ({ value: account.id, label: account.name }))],
    [accounts],
  );

  // El token queda solo en el campo (no en el estado) y el campo se vacía al terminar, salga bien o mal.
  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError("");
    setSummary(null);
    startConnecting(async () => {
      try {
        const result = await connectMetaPagesAction(data);
        if ("error" in result) setError(result.error);
        else setSummary({ connected: result.connected, unmatched: result.unmatched, subscribeErrors: result.subscribeErrors, instagramWarnings: result.instagramWarnings });
      } catch {
        setError("No pudimos conectar las Páginas. Intentá de nuevo.");
      } finally {
        form.reset();
      }
    });
  }

  return <div className="space-y-5">
    <form onSubmit={connect} autoComplete="off" className={`${cardClass} grid gap-3 p-4 sm:p-5`}>
      <label className={labelClass}>Token del usuario del sistema
        <input name="token" type="password" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          className={`${inputClass} mt-1`} minLength={20} maxLength={2000} required readOnly={connecting} />
      </label>
      <div><button type="submit" className={btnPrimary} disabled={connecting}><PendingLabel pending={connecting} idle="Conectar Páginas" busyLabel="Conectando…" /></button></div>
      {error && <p role="alert" className="text-sm text-[var(--destructive)]">{error}</p>}
      {summary && <div role="status" className="space-y-1 text-sm">
        <p>{connectedText(summary.connected)} {unmatchedText(summary)}</p>
        {summary.subscribeErrors.length > 0 && <>
          <p className="text-[var(--destructive)]">No se pudieron suscribir a los mensajes:</p>
          <ul className="list-disc pl-5 text-[var(--destructive)]">{summary.subscribeErrors.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </>}
        {summary.instagramWarnings.map((item, index) => <p key={index} className="text-[var(--destructive)]">{item}</p>)}
      </div>}
    </form>

    <section className={`${cardClass} overflow-hidden`} aria-labelledby="paginas-meta">
      <h2 id="paginas-meta" className="px-4 py-3 text-lg font-semibold sm:px-5">Páginas</h2>
      {pages.length ? <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead><tr className="border-t border-[var(--border)] text-xs text-[var(--muted)]">
            <th className="px-4 py-2 font-medium sm:px-5">Página</th>
            <th className="px-4 py-2 font-medium">Instagram</th>
            <th className="px-4 py-2 font-medium sm:pr-5">Cuenta</th>
          </tr></thead>
          <tbody>{pages.map((page) => <PageRow key={`${page.pageId}:${page.accountId ?? ""}`} page={page} options={options} />)}</tbody>
        </table>
      </div> : <p className="px-4 pb-4 text-sm text-[var(--muted)] sm:px-5">Todavía no hay Páginas conectadas.</p>}
    </section>
  </div>;
}
