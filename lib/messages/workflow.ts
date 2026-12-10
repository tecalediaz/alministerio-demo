export const MESSAGE_PLATFORMS = ["INSTAGRAM", "FACEBOOK", "X", "TIKTOK"] as const;
export type MessagePlatform = (typeof MESSAGE_PLATFORMS)[number];
export const MESSAGE_STATUSES = ["new", "sent_to_area", "ready_to_reply", "responded"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];
export const MESSAGE_FILTERS = ["all", "pending", "responded"] as const;
export type MessageFilter = (typeof MESSAGE_FILTERS)[number];

export function messageFilterStatuses(filter: MessageFilter): MessageStatus[] | null {
  if (filter === "all") return null;
  if (filter === "responded") return ["responded"];
  return ["new", "sent_to_area", "ready_to_reply"];
}

export function resolveWhatsappDraft(saved: string | null, generated: string): string {
  return saved?.trim() || generated;
}

export type AreaWhatsappCase = {
  number: number;
  message: string;
  accountName?: string;
  username?: string;
  platform?: string;
};

/** Publicar al funcionario solamente el código y la consulta. */
export function buildAreaWhatsappText(areaName: string, cases: AreaWhatsappCase[]): string {
  if (cases.length === 0) return "";
  const items = cases.map(({ number, message }) => `M-${number}. ${message.trim()}`).join("\n\n");
  return `Hola, tenemos estas consultas para ${areaName}:\n\n${items}\n\nPor favor, respondé indicando el número de cada caso. Gracias.`;
}

export function buildAllAreasWhatsappText(groups: { areaName: string; cases: AreaWhatsappCase[] }[]): string {
  const populated = groups.filter((group) => group.cases.length > 0);
  if (!populated.length) return "";
  const sections = populated.map((group) => `*${group.areaName}*\n${group.cases.map(({ number, message }) => `M-${number}. ${message.trim()}`).join("\n\n")}`);
  return `Consultas para derivar:\n\n${sections.join("\n\n────────\n\n")}\n\nPor favor, respondé indicando el número de cada caso. Gracias.`;
}

export function canMoveMessageStatus(current: MessageStatus, next: MessageStatus, reply: string): boolean {
  if (current === next) return true;
  if (current === "new") return next === "sent_to_area" || next === "ready_to_reply" && reply.trim().length > 0;
  if (current === "sent_to_area") return next === "ready_to_reply" && reply.trim().length > 0;
  if (current === "ready_to_reply") return next === "responded" && reply.trim().length > 0 || next === "sent_to_area";
  return false;
}

/**
 * Estado del caso al guardar o borrar su respuesta. Un caso ya enviado sigue enviado:
 * borrar o cambiar el texto no lo reabre ni vuelve a habilitar el envío (no se responde dos veces).
 */
export function nextStatusForReply(current: MessageStatus, replyText: string | null | undefined): MessageStatus {
  if (current === "responded") return "responded";
  if (replyText?.trim()) return "ready_to_reply";
  return current === "sent_to_area" ? "sent_to_area" : "new";
}

export type ScreenshotExtraction = { message: string; username: string; platform: MessagePlatform | null };

export function parseScreenshotExtraction(raw: string): ScreenshotExtraction | null {
  try {
    const normalized = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const value: unknown = JSON.parse(normalized);
    if (!value || typeof value !== "object") return null;
    const record = value as Record<string, unknown>;
    if (typeof record.message !== "string" || typeof record.username !== "string") return null;
    if (record.message.length > 10000 || record.username.length > 200) return null;
    const platform = record.platform === null || record.platform === "" ? null : record.platform;
    if (platform !== null && !MESSAGE_PLATFORMS.includes(platform as MessagePlatform)) return null;
    return { message: record.message.trim(), username: record.username.trim(), platform: platform as MessagePlatform | null };
  } catch {
    return null;
  }
}
