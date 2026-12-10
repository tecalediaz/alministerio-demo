import {redirect} from "next/navigation";
import {getSession} from "@/lib/auth/session";
import {canAccessAcreditacion} from "@/lib/auth/roles";
import {loadAreaOptions} from "@/lib/areas/runtime";
import {paginaHrefForSection} from "@/lib/pagina-web";
export const dynamic = "force-dynamic";
export default async function ProgramasPage({searchParams}:{searchParams:Promise<{area?:string}>}) {
  const session = await getSession();
  if (!session || !canAccessAcreditacion(session)) redirect("/");
  const {area} = await searchParams;
  redirect(paginaHrefForSection(session, "programas", await loadAreaOptions(), area));
}
