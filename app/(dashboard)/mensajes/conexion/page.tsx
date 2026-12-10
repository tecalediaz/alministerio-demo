import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { hasPermission } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { listMetaPagesForAdmin } from "@/lib/meta/store";
import { listMessageAccounts } from "@/lib/messages/data";
import { btnSecondary } from "@/lib/ui/styles";
import { ConnectionPanel } from "./connection-panel";

export const dynamic = "force-dynamic";
/** Conectar llama varias veces a Meta (Páginas, Instagram y suscripción de cada una). */
export const maxDuration = 60;

export default async function MetaConnectionPage() {
  const session = await getSession();
  if (!session || !hasPermission(session, "meta.connect")) notFound();
  const [pageRows, accountRows] = await Promise.all([listMetaPagesForAdmin(), listMessageAccounts()]);
  // Solo id y nombre: la ficha de la cuenta (con contraseñas) no sale del servidor.
  const accounts = accountRows.map((row) => ({ id: row.id, name: row.name }));
  const pages = pageRows.map((row) => ({ pageId: row.pageId, name: row.name, igUsername: row.igUsername, accountId: row.accountId }));
  return <div className="space-y-5 pb-12">
    <PageHeader title="Conexión con Meta" actions={<Link href="/mensajes" className={btnSecondary}>Volver a Mensajes</Link>} />
    <ConnectionPanel pages={pages} accounts={accounts} />
  </div>;
}
