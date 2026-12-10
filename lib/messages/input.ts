import { z } from "zod";
import { MESSAGE_PLATFORMS } from "./workflow";

const schema = z.object({
  accountId: z.string().uuid(),
  platform: z.enum(MESSAGE_PLATFORMS),
  socialUsername: z.string().trim().min(1).max(200),
  originalMessage: z.string().trim().min(1).max(10000),
});

export type CreateMessageInput = z.infer<typeof schema>;

export function parseCreateMessageForm(form: FormData): { ok: true; value: CreateMessageInput } | { ok: false; error: string } {
  const result = schema.safeParse({
    accountId: form.get("accountId"),
    platform: form.get("platform"),
    socialUsername: form.get("socialUsername"),
    originalMessage: form.get("originalMessage"),
  });
  if (!result.success) return { ok: false, error: "Completá cuenta, red, usuario y consulta con datos válidos." };
  return { ok: true, value: result.data };
}
