import {redirect} from "next/navigation";
import {canViewTramites} from "@/lib/auth/area-access";
import {getSession} from "@/lib/auth/session";
import {loadAreaOptions} from "@/lib/areas/runtime";
import {paginaHrefForSection} from "@/lib/pagina-web";

export const dynamic = "force-dynamic";

export default async function TramitesAdminPage() {
  const session = await getSession();
  const areas = await loadAreaOptions();
  if (!session || !canViewTramites(session, areas)) redirect("/");
  redirect(paginaHrefForSection(session, "tramites", areas));
}
