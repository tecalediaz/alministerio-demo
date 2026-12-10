import { isDemoMode } from "../demo/mode";

export type DeepseekMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export function isDeepseekConfigured(): boolean {
  return isDemoMode() || Boolean(process.env.DEEPSEEK_API_KEY?.trim());
}

export async function deepseekChatJson(options: {
  messages: DeepseekMessage[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  /** Respuesta simulada para el modo demo; ahí no se llama a DeepSeek. */
  demoReply?: () => unknown;
}): Promise<{ content: string } | { error: string }> {
  if (isDemoMode()) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { content: JSON.stringify(options.demoReply?.() ?? {}) };
  }
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  if (!key) {
    return { error: "Falta DEEPSEEK_API_KEY" };
  }

  let res: Response;
  try {
    res = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? 45_000),
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: options.messages,
        response_format: { type: "json_object" },
        temperature: options.temperature ?? 0.5,
        max_tokens: options.maxTokens ?? 2000,
      }),
    });
  } catch (e) {
    console.error("deepseekChatJson fetch", e);
    return { error: "Error al consultar DeepSeek" };
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("deepseekChatJson", res.status, body.slice(0, 240));
    return { error: "Error al consultar DeepSeek" };
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) return { error: "La IA no devolvió contenido" };
  return { content: unwrapJson(content) };
}

function unwrapJson(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (fenced?.[1] ?? raw).trim();
}
