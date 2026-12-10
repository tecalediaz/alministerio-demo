"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { connectMetaPagesAction, setMetaPageAccountAction } from "@/app/actions/meta";
import { PendingLabel } from "@/components/button-spinner";
import { Select, type SelectOption } from "@/components/select";
import { EmptyState } from "@/components/empty-state";
import { Field } from "@/components/ui/field";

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
  const [warning, setWarning] = useState("");
  const [saving, startSaving] = useTransition();

  function choose(next: string) {
    if (next === accountId) return;
    const previous = accountId;
    setAccountId(next);
    setError("");
    setWarning("");
    startSaving(async () => {
      try {
        const result = await setMetaPageAccountAction({ pageId: page.pageId, accountId: next || null });
        if ("error" in result) { setAccountId(previous); setError(result.error); }
        else if (result.warning) setWarning(result.warning);
      } catch {
        setAccountId(previous);
        setError("No pudimos guardar la asociación. Intentá de nuevo.");
      }
    });
  }

  return <tr>
    <td>
      <p className="font-medium">{page.name}</p>
      {!accountId && <p className="mt-0.5 text-xs text-[var(--warning)]">No recibe mensajes hasta asociarla a una cuenta. Mientras tanto quedan solo en Meta.</p>}
    </td>
    <td data-label="Instagram">{page.igUsername ? `@${page.igUsername}` : <span className="text-[var(--muted)]">Sin Instagram</span>}</td>
    <td data-label="Cuenta" className="sm:w-64">
      <Select options={options} value={accountId} onChange={choose} aria-label={`Cuenta de ${page.name}`} pending={saving} size="sm" className="max-sm:mt-1" />
      {error && <p role="alert" className="field-error">{error}</p>}
      {warning && <p role="status" className="mt-1 text-xs text-[var(--warning)]">{warning}</p>}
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

  const hasWarnings = summary ? summary.subscribeErrors.length > 0 || summary.instagramWarnings.length > 0 || summary.unmatched > 0 || summary.connected === 0 : false;

  return <div className="space-y-4">
    <form onSubmit={connect} autoComplete="off" className="card max-w-3xl">
      <div className="card-body grid gap-3">
        <Field label="Token del usuario del sistema" htmlFor="meta-token" help="Se usa una sola vez para leer las páginas; no queda a la vista después de conectar.">
          <input id="meta-token" name="token" type="password" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
            className="input" minLength={20} maxLength={2000} required readOnly={connecting} />
        </Field>
        <div><button type="submit" className="btn btn-primary" disabled={connecting}><PendingLabel pending={connecting} idle="Conectar páginas" busyLabel="Conectando…" /></button></div>
        {error && <p role="alert" className="banner banner-danger">{error}</p>}
        {summary && <div role="status" className={`banner flex-col gap-1 ${hasWarnings ? "banner-warning" : "banner-success"}`}>
          <p>{connectedText(summary.connected)} {unmatchedText(summary)}</p>
          {summary.subscribeErrors.length > 0 && <>
            <p className="font-medium">No se pudieron suscribir a los mensajes:</p>
            <ul className="list-disc pl-5">{summary.subscribeErrors.map((item, index) => <li key={index}>{item}</li>)}</ul>
          </>}
          {summary.instagramWarnings.map((item, index) => <p key={index}>{item}</p>)}
        </div>}
      </div>
    </form>

    <section className="space-y-2" aria-labelledby="paginas-meta">
      <h2 id="paginas-meta" className="section-title">Páginas conectadas</h2>
      {pages.length ? <div className="table-wrap">
        <table className="data-table stack-sm">
          <thead><tr>
            <th>Página</th>
            <th>Instagram</th>
            <th>Cuenta</th>
          </tr></thead>
          <tbody>{pages.map((page) => <PageRow key={`${page.pageId}:${page.accountId ?? ""}`} page={page} options={options} />)}</tbody>
        </table>
      </div> : <div className="card"><EmptyState title="Todavía no hay páginas conectadas" description="Pegá el token del usuario del sistema y tocá Conectar páginas. Después asociá cada página a su cuenta." /></div>}
    </section>
  </div>;
}
