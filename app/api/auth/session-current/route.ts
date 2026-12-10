import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session-edge";
import { shouldInvalidateSessionCookie } from "@/lib/auth/validate-session-role";

export const dynamic = "force-dynamic";

const STALE = "x-session-stale";

/** Corre en Node. El middleware (Edge) no puede abrir Postgres. */
export async function GET() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return new NextResponse(null, { status: 204 });

  const payload = await verifySessionToken(token);
  if (!payload || (await shouldInvalidateSessionCookie(payload))) {
    return new NextResponse(null, { status: 401, headers: { [STALE]: "1" } });
  }

  return new NextResponse(null, { status: 204 });
}
