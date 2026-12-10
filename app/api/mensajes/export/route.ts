import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { getDb } from "@/db";
import { messageCases, socialAccountDocs } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { toMessagesCsv } from "@/lib/messages/csv";
import { MESSAGE_FILTERS, messageFilterStatuses, type MessageFilter } from "@/lib/messages/workflow";
import { listMessageAreas } from "@/lib/messages/data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !hasPermission(session, "route.messages")) return new Response("Sin permiso", { status: 403 });
  const params = new URL(request.url).searchParams;
  const filter = MESSAGE_FILTERS.includes(params.get("estado") as MessageFilter) ? params.get("estado") as MessageFilter : "all";
  const areas = await listMessageAreas();
  const areaSlug = areas.some((item) => item.slug === params.get("area")) ? params.get("area")! : undefined;
  const query = params.get("q")?.trim().slice(0, 100);
  const clauses = [];
  const statuses = messageFilterStatuses(filter);
  if (statuses) clauses.push(inArray(messageCases.status, statuses));
  if (areaSlug) clauses.push(eq(messageCases.areaSlug, areaSlug));
  if (query) {
    const pattern = `%${query.replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
    clauses.push(or(ilike(messageCases.originalMessage, pattern), ilike(messageCases.socialUsername, pattern))!);
  }
  const rows = await getDb().select({ caseNumber: messageCases.caseNumber, areaSlug: messageCases.areaSlug,
    accountName: socialAccountDocs.name, platform: messageCases.platform, socialUsername: messageCases.socialUsername,
    message: messageCases.originalMessage, status: messageCases.status, officialInfo: messageCases.officialInfo,
    reply: messageCases.replyText, createdAt: messageCases.createdAt,
  }).from(messageCases).innerJoin(socialAccountDocs, eq(messageCases.accountId, socialAccountDocs.id))
    .where(clauses.length ? and(...clauses) : undefined).orderBy(desc(messageCases.createdAt)).limit(5000);
  const csv = toMessagesCsv(rows.map((row) => ({ code: `M-${row.caseNumber}`,
    area: areas.find((item) => item.slug === row.areaSlug)?.name ?? row.areaSlug,
    account: row.accountName, platform: row.platform, username: row.socialUsername, message: row.message,
    status: row.status, officialInfo: row.officialInfo ?? "", reply: row.reply ?? "", createdAt: row.createdAt.toISOString(),
  })));
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="mensajes.csv"', "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
