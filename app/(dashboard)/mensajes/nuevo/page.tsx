import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";

export default async function NewMessagePage() {
  const session = await getSession();
  if (!session || !hasPermission(session, "route.messages")) notFound();
  redirect("/mensajes");
}
