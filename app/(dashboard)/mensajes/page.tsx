import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { listAllMessageCases, listMessageAccounts } from "@/lib/messages/data";
import { parseStructuredDoc } from "@/lib/social-account-doc/schema";
import { btnSecondary, cardClass } from "@/lib/ui/styles";
import { MessageExportButton } from "./message-export-button";
import { MessagesBoard } from "./messages-board";
import { canDeleteMessages } from "@/lib/messages/access";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ abrir?: string }> }) {
  const session = await getSession();
  if (!session || !hasPermission(session, "route.messages")) notFound();
  const [accountRows, messageRows, params] = await Promise.all([listMessageAccounts(), listAllMessageCases(), searchParams]);
  const accounts = accountRows.map((row) => ({
    id: row.id,
    name: row.name,
    platforms: [...new Set(parseStructuredDoc(row.structuredDoc)?.socialNetworks?.map((network) => network.platform) ?? [])],
  }));
  const rows = messageRows.map(({ metaConversationId, metaPlatform, metaPageId, metaLastInboundAt, metaSendError, ...row }) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    meta: metaConversationId && metaPlatform && metaPageId ? {
      conversationId: metaConversationId,
      platform: metaPlatform,
      pageId: metaPageId,
      lastInboundAt: metaLastInboundAt?.toISOString() ?? null,
      sendError: metaSendError,
    } : null,
  }));
  const canConnectMeta = hasPermission(session, "meta.connect");
  return <div className="space-y-5 pb-12">
    {accounts.length ? <MessagesBoard accounts={accounts} rows={rows} openMessageId={params.abrir} canDelete={canDeleteMessages(session)} canConnectMeta={canConnectMeta} /> :
      <><PageHeader title="Mensajes" actions={<>{canConnectMeta && <Link href="/mensajes/conexion" className={btnSecondary}>Conexión con Meta</Link>}<MessageExportButton /></>} />
      <div className={`${cardClass} p-6 text-sm`}>Todavía no hay cuentas. <Link href="/accounts" className="text-[var(--accent)] underline">Abrir Cuentas</Link></div></>}
  </div>;
}
