import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { siteTramites } from "@/db/schema";
import { getObjectWebStreamR2 } from "@/lib/r2";
import { getSession } from "@/lib/auth/session";
import { canManageAreaTramites } from "@/lib/auth/area-access";
import { loadAreaOptions } from "@/lib/areas/runtime";
export const runtime = "nodejs";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; assetId: string }> }) {
  const { id, assetId } = await params;
  if (![id, assetId].every(value => z.string().uuid().safeParse(value).success)) return new Response("Not found", {status:404});
  const [row] = await getDb().select().from(siteTramites).where(eq(siteTramites.id,id)).limit(1);
  if (!row || row.kind !== "documentos") return new Response("Not found", {status:404});
  if (!row.published || row.archivedAt || row.deletedAt) {
    const session = await getSession();
    if (!session || !canManageAreaTramites(session,row.areaSlug,await loadAreaOptions())) return new Response("Not found", {status:404});
  }
  const document = row.typeConfig.documents.find(document => document.id === assetId);
  if (!document?.mimeType || !["application/pdf","image/jpeg","image/png"].includes(document.mimeType)) return new Response("Not found",{status:404});
  const stream = await getObjectWebStreamR2(`site-tramite-documents/${id}/${assetId}`);
  if (!stream) return new Response("Not found", {status:404});
  return new Response(stream, {headers:{
    "Content-Type":document.mimeType,
    "Content-Disposition":`attachment; filename*=UTF-8''${encodeURIComponent(document.fileName ?? "documento")}`,
    "X-Content-Type-Options":"nosniff",
    "Cache-Control":"private, no-store",
    ...(document.size ? {"Content-Length":String(document.size)} : {}),
  }});
}
