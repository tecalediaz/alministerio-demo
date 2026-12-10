import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { messageCaseExists } from "@/lib/messages/data";

export default async function MessageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !hasPermission(session, "route.messages")) notFound();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !await messageCaseExists(id)) notFound();
  redirect(`/mensajes?abrir=${id}`);
}
