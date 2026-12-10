import { notFound } from "next/navigation";
import { z } from "zod";
import { AcreditacionAdmin } from "@/components/acreditacion/acreditacion-admin";
import { getAcreditacionForAdmin } from "@/app/actions/acreditacion";
import { r2Configured } from "@/lib/r2";
export const dynamic = "force-dynamic";
export default async function ProgramaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id !== "nuevo" && !z.string().uuid().safeParse(id).success) notFound();
  const { tramite, pagos } = await getAcreditacionForAdmin(id === "nuevo" ? undefined : id);
  if (id !== "nuevo" && !tramite) notFound();
  return <AcreditacionAdmin tramite={tramite} pagos={pagos} storageReady={r2Configured()} />;
}
