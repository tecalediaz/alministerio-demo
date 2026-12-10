"use server";

import {
  DIFUSION_BRIEF_MIN,
  generateDifusionTitle,
} from "@/lib/ai/generateDifusionWhatsApp";
import { canAccessDifusion } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { z } from "zod";

const summarizeSchema = z.object({
  brief: z
    .string()
    .trim()
    .min(DIFUSION_BRIEF_MIN, "Escribí al menos unas palabras de contexto"),
});

async function requireDifusionSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canAccessDifusion(session)) {
    redirect("/");
  }
  return session;
}

export type SummarizeDifusionState = {
  error?: string;
  title?: string;
};

export async function summarizeDifusionTitleAction(
  brief: string,
): Promise<SummarizeDifusionState> {
  await requireDifusionSession();

  const parsed = summarizeSchema.safeParse({ brief });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const result = await generateDifusionTitle(parsed.data.brief);
  if ("error" in result) {
    return { error: result.error };
  }

  return { title: result.title };
}
