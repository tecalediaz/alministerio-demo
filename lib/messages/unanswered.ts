/** Consulta sin respuesta: la bandeja mira `reply_text`, no el estado interno. */
export function messageHasNoReply(replyText: string | null | undefined) {
  return !replyText?.trim();
}

/** Cuenta consultas sin respuesta de las áreas visibles. Una cuenta ajena no entra en el total. */
export function areaUnansweredCounts(
  accounts: { id: string }[],
  rows: { accountId: string; replyText: string | null | undefined }[],
) {
  const byAccount = new Map<string, number>();
  for (const account of accounts) byAccount.set(account.id, 0);
  for (const row of rows) {
    if (!byAccount.has(row.accountId) || !messageHasNoReply(row.replyText)) continue;
    byAccount.set(row.accountId, (byAccount.get(row.accountId) ?? 0) + 1);
  }
  let total = 0;
  for (const count of byAccount.values()) total += count;
  return { byAccount, total };
}

export type MessageAreaPill = {
  id: string | null;
  name: string;
  unanswered: number;
};

/**
 * «Todas las áreas» queda primera aunque tenga número.
 * Después van las áreas con burbuja (conteo > 0) y al final las que no,
 * cada grupo en el orden relativo en que ya venían. No ordena por magnitud.
 */
export function messageAreaPills(
  accounts: readonly { id: string; name: string }[],
  unansweredByAccount: ReadonlyMap<string, number>,
  totalUnanswered: number,
): MessageAreaPill[] {
  const pending: MessageAreaPill[] = [];
  const rest: MessageAreaPill[] = [];
  for (const account of accounts) {
    const unanswered = unansweredByAccount.get(account.id) ?? 0;
    const pill: MessageAreaPill = { id: account.id, name: account.name, unanswered };
    if (unanswered > 0) pending.push(pill);
    else rest.push(pill);
  }
  return [{ id: null, name: "Todas las áreas", unanswered: totalUnanswered }, ...pending, ...rest];
}
