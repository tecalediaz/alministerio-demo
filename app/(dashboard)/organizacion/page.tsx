import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PendingLink } from "@/components/pending-link";
import { AreaCatalogList } from "@/components/areas/area-catalog-list";
import { canManageAreaCatalog, remainingSuggestions } from "@/lib/areas/catalog";
import { loadAreaRecords } from "@/lib/areas/runtime";
import { getSession } from "@/lib/auth/session";
import { IconPlus } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";

export const dynamic = "force-dynamic";

export default async function AreasCatalogPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canManageAreaCatalog(session.roleSlug)) redirect("/");

  // Misma lectura (cacheada por pedido) que usa el layout: no se vuelven a pedir las áreas.
  const areas = await loadAreaRecords();
  const suggestions = remainingSuggestions(new Set(areas.map((area) => area.slug)));

  return (
    <div className="w-full space-y-4 pb-12">
      <PageHeader
        title="Áreas"
        description={
          areas.length === 0
            ? "Todavía no cargaste ninguna"
            : areas.length === 1
              ? "1 área en el catálogo del sitio"
              : `${areas.length} áreas en el catálogo del sitio`
        }
        actions={
          <PendingLink href="/organizacion/nueva" className="btn btn-primary">
            <IconPlus />
            <ShortLabel long="Nueva área" short="Nueva" />
          </PendingLink>
        }
      />
      <AreaCatalogList areas={areas} suggestions={suggestions} />
    </div>
  );
}
