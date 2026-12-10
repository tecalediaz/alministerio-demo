import {notFound, redirect} from "next/navigation";
import {getSession} from "@/lib/auth/session";
import {loadAreaOptions} from "@/lib/areas/runtime";
import {canAccessPaginaWeb, defaultPaginaHref} from "@/lib/pagina-web";

export const dynamic = "force-dynamic";

export default async function AreasPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/areas");
  const areas = await loadAreaOptions();
  if (!canAccessPaginaWeb(session, areas)) notFound();
  redirect(defaultPaginaHref(session, areas));
}
