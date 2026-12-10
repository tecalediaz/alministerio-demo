import { isPendingCase, type CaseStateInput } from "./case-state";

/** Consulta sin texto de respuesta. Para saber si está pendiente usá `isPendingCase`: una respuesta sin enviar también lo está. */
export function messageHasNoReply(replyText: string | null | undefined) {
  return !replyText?.trim();
}

/**
 * Cuenta por área las consultas pendientes (sin respuesta o con respuesta lista sin enviar).
 * Una cuenta ajena no entra en el total.
 */
export function areaPendingCounts(
  accounts: { id: string }[],
  rows: (CaseStateInput & { accountId: string })[],
) {
  const byAccount = new Map<string, number>();
  for (const account of accounts) byAccount.set(account.id, 0);
  for (const row of rows) {
    if (!byAccount.has(row.accountId) || !isPendingCase(row)) continue;
    byAccount.set(row.accountId, (byAccount.get(row.accountId) ?? 0) + 1);
  }
  let total = 0;
  for (const count of byAccount.values()) total += count;
  return { byAccount, total };
}

export type MessageAreaPill = {
  id: string | null;
  name: string;
  pending: number;
};

/**
 * «Todas las áreas» queda primera aunque tenga número.
 * Después van las áreas con burbuja (conteo > 0) y al final las que no,
 * cada grupo en el orden relativo en que ya venían. No ordena por magnitud.
 */
export function messageAreaPills(
  accounts: readonly { id: string; name: string }[],
  pendingByAccount: ReadonlyMap<string, number>,
  totalPending: number,
): MessageAreaPill[] {
  const withPending: MessageAreaPill[] = [];
  const rest: MessageAreaPill[] = [];
  for (const account of accounts) {
    const pending = pendingByAccount.get(account.id) ?? 0;
    const pill: MessageAreaPill = { id: account.id, name: account.name, pending };
    if (pending > 0) withPending.push(pill);
    else rest.push(pill);
  }
  return [{ id: null, name: "Todas las áreas", pending: totalPending }, ...withPending, ...rest];
}
