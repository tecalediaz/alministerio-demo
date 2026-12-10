import { DifusionClient } from "@/components/difusion/difusion-client";
import { PageHeader } from "@/components/page-header";
import { canAccessDifusion } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function DifusionPage() {
  const session = await getSession();
  if (!session || !canAccessDifusion(session)) {
    redirect("/");
  }

  return (
    <div>
      <PageHeader title="Difusión" description="Armá un mensaje para WhatsApp con un título resumido y los enlaces de la publicación." />
      <DifusionClient />
    </div>
  );
}
