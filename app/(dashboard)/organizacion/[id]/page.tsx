import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { AreaCatalogForm } from "@/components/areas/area-catalog-form";
import { getDb } from "@/db";
import { AREA_NEED_LABEL, canManageAreaCatalog } from "@/lib/areas/catalog";
import { createAreaStore } from "@/lib/areas/store";
import { getSession } from "@/lib/auth/session";
import { r2Configured } from "@/lib/r2";

export const dynamic = "force-dynamic";

export default async function AreaCatalogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canManageAreaCatalog(session.roleSlug)) redirect("/");

  const { id } = await params;
  const store = createAreaStore(getDb());
  const [record, accounts] = await Promise.all([store.getArea(id), store.listAccountOptions()]);
  if (!record) notFound();

  return (
    <div className="w-full space-y-4">
      <PageHeader
        title={record.area.name}
        description={`${record.area.kind} · ${AREA_NEED_LABEL[record.area.need]}`}
        backHref="/organizacion"
        backLabel="Áreas"
      />
      <AreaCatalogForm
        area={record.area}
        sedes={record.sedes}
        accounts={accounts}
        storageReady={r2Configured()}
      />
    </div>
  );
}
