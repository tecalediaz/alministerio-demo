import { isDemoMode } from "@/lib/demo/mode";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PendingLink } from "@/components/pending-link";
import { AreaCatalogList } from "@/components/areas/area-catalog-list";
import { getDb } from "@/db";
import { canManageAreaCatalog, remainingSuggestions } from "@/lib/areas/catalog";
import { createAreaStore } from "@/lib/areas/store";
import { getSession } from "@/lib/auth/session";
import { btnPrimary } from "@/lib/ui/styles";

export const dynamic = "force-dynamic";

export default async function AreasCatalogPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canManageAreaCatalog(session.roleSlug)) redirect("/");

  const store = createAreaStore(getDb());
  const areas = await store.listAreas();
  // Las sugerencias nombran áreas reales; la demo trabaja solo con áreas inventadas.
  const suggestions = isDemoMode() ? [] : remainingSuggestions(new Set(areas.map((area) => area.slug)));

  return (
    <div className="w-full pb-12">
      <PageHeader
        title="Áreas"
        actions={
          <PendingLink href="/organizacion/nueva" className={btnPrimary}>
            Nueva área
          </PendingLink>
        }
      />
      <AreaCatalogList areas={areas} suggestions={suggestions} />
    </div>
  );
}
