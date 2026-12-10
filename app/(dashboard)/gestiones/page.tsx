import {redirect} from "next/navigation";
import {getSession} from "@/lib/auth/session";
import {loadAreaOptions} from "@/lib/areas/runtime";
import {canAccessPaginaSection, paginaHrefForSection} from "@/lib/pagina-web";

export const dynamic = "force-dynamic";

export default async function GestionesPage() {
  const session = await getSession();
  const areas = await loadAreaOptions();
  if (!session || !canAccessPaginaSection(session, "destacados", areas)) redirect("/");
  redirect(paginaHrefForSection(session, "destacados", areas));
}
