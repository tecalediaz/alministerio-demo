import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { siteTramites } from "@/db/schema";
import { siteTramiteR2Key } from "@/lib/site-tramites";
import { getObjectWebStreamR2, headObjectR2 } from "@/lib/r2";
import { getSession } from "@/lib/auth/session";
import { canManageAreaTramites } from "@/lib/auth/area-access";
import { loadAreaOptions } from "@/lib/areas/runtime";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return new NextResponse("Not found", { status: 404 });
  }

  const db = getDb();
  const [row] = await db
    .select({ id: siteTramites.id, imageUrl: siteTramites.imageUrl, areaSlug: siteTramites.areaSlug, published: siteTramites.published, archivedAt: siteTramites.archivedAt })
    .from(siteTramites)
    .where(eq(siteTramites.id, id))
    .limit(1);
  if (!row) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (!row.published || row.archivedAt) {
    const session = await getSession();
    if (!session || !canManageAreaTramites(session, row.areaSlug, await loadAreaOptions())) return new NextResponse("Not found", { status: 404 });
  }

  const version = new URL(request.url).searchParams.get("v");
  const imageVersion = version && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(version) ? version : undefined;
  if (version && !imageVersion && !/^\d+$/.test(version)) return new NextResponse("Not found", { status: 404 });
  if (imageVersion) {
    let currentVersion;
    try { currentVersion = row.imageUrl ? new URL(row.imageUrl).searchParams.get("v") : null; } catch { return new NextResponse("Not found", { status: 404 }); }
    if (currentVersion !== imageVersion) return new NextResponse("Not found", { status: 404 });
  }

  const key = siteTramiteR2Key(id, imageVersion);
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
      "Cache-Control": row.published && !row.archivedAt ? "public, max-age=3600, stale-while-revalidate=86400" : "private, no-store",
    },
  });
}
