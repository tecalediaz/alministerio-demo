import { z } from "zod";
import { deepseekChatJson, isDeepseekConfigured } from "@/lib/ai/deepseek";

const platformCopySchema = z.object({
  copy: z.string(),
  formatSuggestion: z.string().optional(),
  hashtags: z.array(z.string()).optional(),
});

const outputSchema = z.object({
  facebook: platformCopySchema,
  instagram: platformCopySchema,
  x: platformCopySchema,
  globalNotes: z.string().optional(),
});

export type AiDraftOutput = z.infer<typeof outputSchema>;

/** Asegura que los hashtags del JSON lleguen al texto guardado si el modelo los dejó solo en el array. */
function withHashtagsAppended(
  copy: string,
  hashtags: string[] | undefined,
): string {
  if (!hashtags?.length) return copy;
  const normalized = hashtags.map((h) => {
    const t = h.trim();
    if (!t) return "";
    return t.startsWith("#") ? t : `#${t}`;
  }).filter(Boolean);
  if (!normalized.length) return copy;
  const missing = normalized.filter((h) => !copy.includes(h));
  if (!missing.length) return copy;
  return `${copy.trim()}\n\n${missing.join(" ")}`.trim();
}

function normalizeDraftOutput(out: AiDraftOutput): AiDraftOutput {
  return {
    ...out,
    facebook: {
      ...out.facebook,
      copy: withHashtagsAppended(out.facebook.copy, out.facebook.hashtags),
    },
    instagram: {
      ...out.instagram,
      copy: withHashtagsAppended(out.instagram.copy, out.instagram.hashtags),
    },
    x: {
      ...out.x,
      copy: withHashtagsAppended(out.x.copy, out.x.hashtags),
    },
  };
}

/** Sin texto fuente / caption: no generar copias para redes (textareas vacíos). */
function emptyMultiPlatformDraft(): AiDraftOutput {
  return {
    facebook: { copy: "", formatSuggestion: "", hashtags: [] },
    instagram: { copy: "", formatSuggestion: "", hashtags: [] },
    x: { copy: "", formatSuggestion: "", hashtags: [] },
    globalNotes: undefined,
  };
}

export async function generateMultiPlatformDrafts(input: {
  sourceText: string;
  hasImage: boolean;
  hasVideo: boolean;
}): Promise<AiDraftOutput> {
  if (!input.sourceText?.trim()) {
    return emptyMultiPlatformDraft();
  }

  if (!isDeepseekConfigured()) {
    return fallbackDraft(input);
  }
  const system = `Sos asistente de comunicación institucional del Ministerio de Desarrollo Comunitario de la Provincia de Los Aromos.

ÁREAS TEMÁTICAS — Detectá automáticamente cuál aplica y adaptá tono, vocabulario y emojis:
• Deportes y recreación (clubes, entrenamientos, torneos, polideportivos)
• Educación y formación (talleres, capacitaciones, cursos)
• Discapacidad e inclusión (accesibilidad, actividades inclusivas, derechos)
• Personas mayores (talleres, encuentros, vida activa)
• Alimentación comunitaria (comedores, merenderos, huertas)
• Operativos territoriales (servicios en barrios, atención integral)
• Cultura y eventos (ferias, festivales, muestras)
• Salud y bienestar (jornadas de salud, prevención)
• Programas sociales y gestión (anuncios, convenios, articulación con otras instituciones)

REGLAS DE ESTILO:
1. NO menciones el nombre del ministerio, del gobierno ni de autoridades a menos que el texto fuente lo haga explícitamente. Centrá el mensaje en el hecho concreto.
2. Tono cercano y de acción: primera persona plural ("Llevamos adelante", "Fortalecemos", "Realizamos", "Acompañamos"). Evitá slogans vacíos; priorizá datos: qué, dónde, cuándo, para quién.
3. Estructura flexible: podés empezar con emoji + frase fuerte, con un dato concreto, o con narrativa. Decidí según el contenido; no sigas siempre el mismo patrón.
4. Emojis: pocos y pertinentes al área (⚽💪 deportes, 📚🎓 educación, 🤝❤️ acompañamiento social, 🏘️📍 territorio, 🎭🎉 cultura, 🤸‍♀️ salud). No hagas líneas solo de emojis. FB/IG: 2-5 emojis; X: 0-2.
5. Datos concretos siempre que estén: lugar, fecha, hora, destinatarios.
6. Menciones @: NO incluir menciones salvo que el texto fuente las mencione explícitamente.

HASHTAGS:
- Siempre incluí #LosAromos y #DesarrolloComunitario como base.
- Sumá 1-3 hashtags temáticos según el área (ej: #Deporte, #Inclusion, #PersonasMayores, #AlimentacionComunitaria). No inventes campañas inexistentes.
- Completá también el array "hashtags" con los mismos.

EJEMPLOS (para que entiendas el estilo esperado):

Ejemplo 1 — Operativo territorial:
"🏘️ ¡Estamos en el barrio Las Acacias!
Llevamos adelante un operativo territorial integral para acercar servicios esenciales a cada vecino y vecina. 🤝✨
#LosAromos #DesarrolloComunitario"

Ejemplo 2 — Deportes:
"⚽ Entrenamiento juvenil a puro compromiso
Chicas y chicos de las escuelas deportivas compartieron una intensa jornada en el polideportivo del barrio, con esfuerzo y trabajo en equipo. 💪
#LosAromos #DesarrolloComunitario #Deporte"

Ejemplo 3 — Personas mayores:
"🎉 Cierre de talleres para personas mayores en el Parque Central
Durante toda la temporada compartimos actividades recreativas, deporte y espacios de encuentro que promueven una vida activa. ☀️
#LosAromos #DesarrolloComunitario #PersonasMayores"

Ejemplo 4 — Programa social:
"➡️ Ya está abierta la inscripción a las huertas comunitarias en todos los barrios de la ciudad. 🌱
#LosAromos #DesarrolloComunitario #AlimentacionComunitaria"

FORMATO DE RESPUESTA — Respondé SOLO con JSON válido:
{"facebook":{"copy":"...","formatSuggestion":"...","hashtags":[]},"instagram":{...},"x":{...},"globalNotes":"..."}

PLATAFORMAS:
- Facebook: copy más explicativo, desarrollá beneficios o contexto del programa/actividad. Puede tener varios párrafos.
- Instagram: sugerí formato en formatSuggestion (carrusel, reel, post único); copy con párrafos cortos y lectura móvil.
- X: máximo 280 caracteres en "copy" (contá bien); priorizá el mensaje principal; hashtags solo si entran sin recortar lo esencial.

Si el texto o caption fuente está vacío, devolvé JSON con "copy" y "formatSuggestion" como strings vacíos y "hashtags" como [] para facebook, instagram y x. No inventes contenido.`;

  const userContent = [
    `Texto o caption recibido: ${input.sourceText || "(vacío)"}`,
    `Hay imagen: ${input.hasImage}`,
    `Hay video: ${input.hasVideo}`,
  ].join("\n");

  try {
    const result = await deepseekChatJson({
      temperature: 0.6,
      maxTokens: 2500,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userContent },
      ],
    });
    if ("error" in result) return fallbackDraft(input);
    const parsed = outputSchema.safeParse(JSON.parse(result.content));
    if (!parsed.success) return fallbackDraft(input);
    let out = normalizeDraftOutput(parsed.data);
    if (out.x.copy.length > 280) {
      out = { ...out, x: { ...out.x, copy: out.x.copy.slice(0, 277) + "…" } };
    }
    return out;
  } catch {
    return fallbackDraft(input);
  }
}

function fallbackDraft(input: {
  sourceText: string;
  hasImage: boolean;
  hasVideo: boolean;
}): AiDraftOutput {
  if (!input.sourceText?.trim()) {
    return emptyMultiPlatformDraft();
  }

  const base = input.sourceText.trim();
  const short =
    base.length > 260 ? base.slice(0, 257).trimEnd() + "…" : base;
  return {
    facebook: {
      copy: base,
      formatSuggestion: "Post de imagen o carrusel",
      hashtags: [],
    },
    instagram: {
      copy: `${base}\n\n#comunidad`,
      formatSuggestion: input.hasVideo ? "Reels" : "Post cuadrado o carrusel",
      hashtags: ["#comunidad"],
    },
    x: {
      copy: short,
      formatSuggestion: "Post único",
      hashtags: [],
    },
    globalNotes: "Borrador automático sin API de IA (configurá DEEPSEEK_API_KEY).",
  };
}
