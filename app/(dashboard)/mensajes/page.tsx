import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { recentSentCutoff } from "@/lib/messages/case-state";
import { listBoardMessageCases, listCommunicationUsers, listMessageAccountPlatforms, messageBoardFingerprint } from "@/lib/messages/data";
import { EmptyState } from "@/components/empty-state";
import { MessagesBoard } from "./messages-board";
import { canDeleteMessages } from "@/lib/messages/access";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ abrir?: string }> }) {
  const session = await getSession();
  if (!session || !hasPermission(session, "route.messages")) notFound();
  const params = await searchParams;
  const openId = typeof params.abrir === "string" && UUID.test(params.abrir) ? params.abrir : undefined;
  const sentSince = recentSentCutoff(new Date());
  // Pendientes completas y enviadas de los últimos días; la huella va primero para no perder un cambio del medio.
  const fingerprint = await messageBoardFingerprint();
  const [accounts, rows, people] = await Promise.all([
    listMessageAccountPlatforms(),
    listBoardMessageCases(sentSince, openId),
    listCommunicationUsers(),
  ]);
  const canConnectMeta = hasPermission(session, "meta.connect");
  return <div className="pb-12">
    {accounts.length ? <MessagesBoard
      accounts={accounts}
      rows={rows}
      people={people}
      currentUserId={session.sub}
      fingerprint={fingerprint}
      openMessageId={openId}
      canDelete={canDeleteMessages(session)}
      canConnectMeta={canConnectMeta}
    /> :
      <div className="space-y-4">
        <PageHeader title="Mensajes" actions={canConnectMeta ? <Link href="/mensajes/conexion" className="btn btn-secondary"><span className="label-long">Conexión con Meta</span><span className="label-short">Meta</span></Link> : undefined} />
        <div className="card">
          <EmptyState
            title="Todavía no hay cuentas"
            description="Las consultas se ordenan por área. Creá una cuenta con sus redes para empezar a cargar mensajes."
            action={<Link href="/accounts" className="btn btn-secondary">Abrir Cuentas</Link>}
          />
        </div>
      </div>}
  </div>;
}
