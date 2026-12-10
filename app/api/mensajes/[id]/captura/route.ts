import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { messageCaseScreenshots } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !hasPermission(session, "route.messages")) return new Response("Sin permiso", { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("No encontrada", { status: 404 });
  const [row] = await getDb().select({ data: messageCaseScreenshots.imageBase64 }).from(messageCaseScreenshots)
    .where(eq(messageCaseScreenshots.caseId, id)).limit(1);
  if (!row) return new Response("No hay captura", { status: 404 });
  const bytes = Buffer.from(row.data, "base64");
  const download = new URL(request.url).searchParams.has("descargar");
  return new Response(bytes, { headers: {
    "Content-Type": "image/jpeg",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="mensaje-${id}.jpg"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
