import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PendingLink } from "@/components/pending-link";
import { AreaCatalogForm } from "@/components/areas/area-catalog-form";
import { getDb } from "@/db";
import { AREA_SUGGESTIONS, canManageAreaCatalog } from "@/lib/areas/catalog";
import { createAreaStore } from "@/lib/areas/store";
import { getSession } from "@/lib/auth/session";
import { r2Configured } from "@/lib/r2";
import { btnSecondary } from "@/lib/ui/styles";

export const dynamic = "force-dynamic";

export default async function NuevaAreaPage({
  searchParams,
}: {
  searchParams: Promise<{ sugerencia?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canManageAreaCatalog(session.roleSlug)) redirect("/");

  const { sugerencia } = await searchParams;
  const store = createAreaStore(getDb());
  const [areas, accounts] = await Promise.all([store.listAreas(), store.listAccountOptions()]);
  const suggestion = AREA_SUGGESTIONS.find((item) => item.slug === (sugerencia ?? "").trim()) ?? null;
  if (suggestion) {
    const existing = areas.find((area) => area.slug === suggestion.slug);
    if (existing) redirect(`/organizacion/${existing.id}`);
  }

  return (
    <div className="w-full pb-12">
      <PageHeader
        title="Nueva área"
        actions={
          <PendingLink href="/organizacion" className={btnSecondary}>
            Volver
          </PendingLink>
        }
      />
      <AreaCatalogForm
        accounts={accounts}
        suggestion={suggestion}
        storageReady={r2Configured()}
      />
    </div>
  );
}
