import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { siteTramiteEmailJobs, siteTramiteSubmissions } from "@/db/schema";
import { buildSubmissionNoticeEmail, nextEmailAttempt } from "@/lib/submission-tools";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { EmailDeliveryError, getEmailConfig, sendEmail } from "@/lib/email";

export async function processSubmissionEmails() {
  const config = getEmailConfig();
  const db = getDb();
  // Expired leases are ambiguous: preserve the record and require an explicit retry.
  await db.execute(sql`UPDATE site_tramite_email_jobs SET status = 'failed', last_error = 'El proceso de envío se interrumpió. Revisá en Resend si el correo salió antes de reenviar.', locked_at = NULL, updated_at = now() WHERE status = 'processing' AND locked_at < now() - interval '5 minutes'`);
  let sent = 0, failed = 0, retried = 0;
  for (let n = 0; n < 5; n++) {
    const result = await db.execute(sql`WITH candidate AS (
      SELECT id FROM site_tramite_email_jobs WHERE status = 'pending' AND next_attempt_at <= now() AND attempts < 4
      ORDER BY next_attempt_at, id FOR UPDATE SKIP LOCKED LIMIT 1
    ) UPDATE site_tramite_email_jobs j SET status = 'processing', attempts = attempts + 1, locked_at = now(), updated_at = now()
      FROM candidate c WHERE j.id = c.id RETURNING j.id`);
    const claim = result.rows[0] as { id?: string } | undefined;
    if (!claim?.id) break;
    const [job] = await db.select().from(siteTramiteEmailJobs).where(eq(siteTramiteEmailJobs.id, claim.id));
    const [submission] = await db.select({ id: siteTramiteSubmissions.id, areaSlug: siteTramiteSubmissions.areaSlug, tramiteTitle: siteTramiteSubmissions.tramiteTitle, createdAt: siteTramiteSubmissions.createdAt }).from(siteTramiteSubmissions).where(eq(siteTramiteSubmissions.id, job.submissionId));
    let delivered;
    try {
      const areas = await loadAreaOptions();
      const content = buildSubmissionNoticeEmail(submission, { appUrl: config.appUrl, areaName: areas.find((area) => area.slug === submission.areaSlug)?.name });
      // La misma clave en cada reintento: si Resend ya lo envió, no manda otro.
      delivered = await sendEmail({ ...content, to: job.recipient }, config, { idempotencyKey: `submission-notice/${job.id}` });
    } catch (error) {
      const next = nextEmailAttempt(job.attempts, error instanceof EmailDeliveryError && error.transient);
      await db.update(siteTramiteEmailJobs).set({ status: next ? "pending" : "failed", nextAttemptAt: next ?? new Date(), lockedAt: null, lastError: error instanceof Error ? error.message.slice(0, 1000) : "Error de envío.", updatedAt: new Date() }).where(and(eq(siteTramiteEmailJobs.id, job.id), eq(siteTramiteEmailJobs.status, "processing"), eq(siteTramiteEmailJobs.attempts, job.attempts)));
      if (next) retried++; else failed++;
      continue;
    }
    // Keep this write outside the delivery catch: a lost acknowledgement must not trigger another SMTP send.
    await db.update(siteTramiteEmailJobs).set({ status: "sent", lockedAt: null, lastError: null, providerMessageId: delivered.messageId, providerLogId: delivered.logId, updatedAt: new Date() }).where(and(eq(siteTramiteEmailJobs.id, job.id), eq(siteTramiteEmailJobs.status, "processing"), eq(siteTramiteEmailJobs.attempts, job.attempts)));
    sent++;
  }
  return { sent, failed, retried };
}
