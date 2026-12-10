import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { siteGestiones } from "@/db/schema";
import { resolveGestionImageKey } from "@/lib/gestiones";
import { getObjectWebStreamR2, headObjectR2 } from "@/lib/r2";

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
    .select({ id: siteGestiones.id, imageKey: siteGestiones.imageKey })
    .from(siteGestiones)
    .where(eq(siteGestiones.id, id))
    .limit(1);
  if (!row) {
    return new NextResponse("Not found", { status: 404 });
  }

  const key = resolveGestionImageKey(id, row.imageKey);
  if (!key) return new NextResponse("Not found", { status: 404 });
  const [head, stream] = await Promise.all([
    headObjectR2(key),
    getObjectWebStreamR2(key),
  ]);
  if (!stream) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(stream, {
    headers: {
      "Content-Type": head?.contentType || "image/webp",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
