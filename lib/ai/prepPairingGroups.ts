import { z } from "zod";
import { deepseekChatJson, isDeepseekConfigured } from "@/lib/ai/deepseek";

export type PrepItemForPairing = {
  id: string;
  tipo: "COPY" | "MEDIA";
  copyText: string | null;
  mediaCount: number;
  createdAt: Date;
};

const groupsSchema = z.object({
  groups: z.array(z.array(z.string().uuid())),
});

function excerpt(text: string | null, max: number): string {
  const t = text?.trim() ?? "";
  if (!t) return "(vacío)";
  return t.length <= max ? t : `${t.slice(0, max)}…`;
}

/**
 * Sugiere grupos de ids que podrían unirse (copy + media(s)). Solo para resaltar en UI.
 */
export async function suggestPrepPairingGroups(
  items: PrepItemForPairing[],
): Promise<string[][]> {
  if (items.length < 2) return [];

  const copies = items.filter((i) => i.tipo === "COPY");
  const medias = items.filter((i) => i.tipo === "MEDIA");
  if (copies.length === 0 || medias.length === 0) return [];

  if (!isDeepseekConfigured()) return [];

  const lines = items
    .slice()
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((i) => {
      const fecha = i.createdAt.toISOString().slice(0, 16).replace("T", " ");
      if (i.tipo === "COPY") {
        return `- ${i.id} COPY [${fecha}] texto: ${JSON.stringify(excerpt(i.copyText, 400))}`;
      }
      return `- ${i.id} MEDIA [${fecha}] archivos:${i.mediaCount}`;
    })
    .join("\n");

  try {
    const result = await deepseekChatJson({
      temperature: 0.35,
      maxTokens: 1200,
      messages: [
        {
          role: "system",
          content: `Sos asistente interno de un equipo de redes (ministerio).
Recibís ítems COPY y MEDIA en preparación. Armá grupos donde un copy encaje con uno o más medios por tema o coherencia.
Respondé SOLO JSON: {"groups":[["uuid-copy","uuid-media",...],...]}
- Cada grupo debe tener al menos 1 COPY y 1 MEDIA (podés poner varios MEDIA con el mismo COPY).
- Un mismo id no puede aparecer en dos grupos.
- Si un ítem no encaja en ningún grupo razonable, no lo incluyas (omitilo).
- Usá solo UUIDs que aparecen en la lista.`,
        },
        { role: "user", content: `Ítems:\n${lines}` },
      ],
    });
    if ("error" in result) return [];
    const parsed = groupsSchema.safeParse(JSON.parse(result.content));
    if (!parsed.success) return [];

    const valid = new Set(items.map((i) => i.id));
    const used = new Set<string>();
    const out: string[][] = [];

    for (const g of parsed.data.groups) {
      const clean = g.filter((id) => valid.has(id) && !used.has(id));
      const hasCopy = clean.some((id) => items.find((x) => x.id === id)?.tipo === "COPY");
      const hasMedia = clean.some((id) => items.find((x) => x.id === id)?.tipo === "MEDIA");
      if (clean.length < 2 || !hasCopy || !hasMedia) continue;
      clean.forEach((id) => used.add(id));
      out.push(clean);
    }

    return out;
  } catch (e) {
    console.error("suggestPrepPairingGroups", e);
    return [];
  }
}
