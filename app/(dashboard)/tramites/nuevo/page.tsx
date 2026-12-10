
import { PendingLink } from "@/components/pending-link";
import { btnSecondary } from "@/lib/ui/styles";
import { PageHeader } from "@/components/page-header";
import { TramiteEditor } from "@/components/tramites/tramite-editor";
import { canAccessTramites } from "@/lib/auth/roles";
import { manageableTramiteAreas } from "@/lib/tramite-management";
import { getSession } from "@/lib/auth/session";
import { r2Configured } from "@/lib/r2";
import {canManageAreaContent} from "@/lib/auth/area-access";
import { loadAreaOptions, loadAreaRecords } from "@/lib/areas/runtime";
import { paginaHref, paginaHrefForSection } from "@/lib/pagina-web";
import { redirect,notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function NuevoTramitePage({searchParams}:{searchParams:Promise<{area?:string}>}) {
  const {area}=await searchParams;
  const session = await getSession();
  if (!session || !canAccessTramites(session)) {
    redirect("/");
  }
  const areas = await loadAreaOptions();
  const records = await loadAreaRecords();
  if(area&&!canManageAreaContent(session,area,areas))notFound();
  const areaOptions = manageableTramiteAreas(session, records).filter(a=>!area||session.roleSlug!=="area"||a.slug===area);
  if (!areaOptions.length) redirect("/");
  const backHref = area ? paginaHref("tramites", {kind:"area", slug:area}) : paginaHrefForSection(session, "tramites", areas);

  return (
    <div className="w-full pb-12">
      <PageHeader title="Nuevo trámite" actions={<PendingLink href={backHref} className={btnSecondary}>Volver</PendingLink>} />
      <div className="mt-8">
        <TramiteEditor storageReady={r2Configured()} areaOptions={areaOptions} />
      </div>
    </div>
  );
}
