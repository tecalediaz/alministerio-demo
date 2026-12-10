"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { siteTramiteEmailJobs } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { currentAccessWhere } from "@/lib/auth/current-access-query";

export async function retrySubmissionNotice(formData: FormData) {
  const session = await getSession();
  if (!session || session.roleSlug !== "admin") throw new Error("Sin permiso.");
  const id = String(formData.get("jobId") ?? "");
  if (!z.string().uuid().safeParse(id).success) throw new Error("Aviso inválido.");
  await getDb().update(siteTramiteEmailJobs).set({ status: "pending", attempts: 0, lockedAt: null, nextAttemptAt: new Date(), lastError: null, updatedAt: new Date() }).where(and(eq(siteTramiteEmailJobs.id, id), eq(siteTramiteEmailJobs.status, "failed"), currentAccessWhere(session)));
  revalidatePath("/avisos");
}
