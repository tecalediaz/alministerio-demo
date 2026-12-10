import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { siteGestiones } from "@/db/schema";
import { resolveGestionImageKey } from "@/lib/gestiones";
import { canManageGestionScope } from "@/lib/gestiones-access";
import { getSession } from "@/lib/auth/session";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { getObjectWithTypeR2 } from "@/lib/r2-object";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return new NextResponse("Not found", { status: 404 });
  }

  const db = getDb();
  const [row] = await db
    .select({ id: siteGestiones.id, imageKey: siteGestiones.imageKey, areaSlug: siteGestiones.areaSlug, published: siteGestiones.published })
    .from(siteGestiones)
    .where(eq(siteGestiones.id, id))
    .limit(1);
  if (!row) {
    return new NextResponse("Not found", { status: 404 });
  }
  // Sin publicar, solo la ve quien puede editar ese destacado (vista previa en el panel).
  if (!row.published) {
    const session = await getSession();
    if (!session || !canManageGestionScope(session, row.areaSlug, await loadAreaOptions())) {
      return new NextResponse("Not found", { status: 404 });
    }
  }

  const key = resolveGestionImageKey(id, row.imageKey);
  if (!key) return new NextResponse("Not found", { status: 404 });
  const object = await getObjectWithTypeR2(key);
  if (!object) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(object.stream, {
    headers: {
      "Content-Type": object.contentType || "image/webp",
      "Cache-Control": row.published ? "public, max-age=3600, stale-while-revalidate=86400" : "private, no-store",
    },
  });
}
