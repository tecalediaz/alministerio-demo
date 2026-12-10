import { z } from "zod";
import { isSafeProfileUrl } from "./profile-url";

export const socialAccountHighlightSchema = z.object({
  label: z.string(),
  value: z.string(),
  /** 0–100 para barra visual opcional */
  barPercent: z.number().min(0).max(100).optional(),
});

/** Red social con credenciales y enlace de perfil */
export const socialNetworkSchema = z.object({
  platform: z.enum(["INSTAGRAM", "FACEBOOK", "X", "TIKTOK"]),
  username: z.string().optional(),
  password: z.string().optional(),
  profileUrl: z.string().optional(),
  notes: z.string().optional(),
});

/** Miembro del equipo responsable de la cuenta */
export const teamMemberSchema = z.object({
  role: z.string(),
  name: z.string(),
  email: z.string().optional(),
  phone: z.string().optional(),
});

export const socialAccountSectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  bodyMarkdown: z.string(),
  tags: z.array(z.string()).optional(),
});

export const socialAccountContactSchema = z.object({
  /** Encabezado del bloque (ej. órgano o área normativa). */
  heading: z.string().optional(),
  /** Lista de términos o formulaciones aprobadas (una entrada = un ítem). */
  terms: z.array(z.string()).optional(),
  /** Qué no publicar, temas sensibles, lineamientos largos. */
  sensitiveGuidelines: z.string().optional(),
  /** Campos opcionales de contacto (datos puntuales; compat. con filas antiguas). */
  role: z.string().optional(),
  name: z.string().optional(),
  channel: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  location: z.string().optional(),
});

export const structuredSocialAccountDocSchema = z.object({
  summary: z.string(),
  /** Correo electrónico principal de la cuenta / contacto */
  email: z.string().optional(),
  highlights: z.array(socialAccountHighlightSchema).default([]),
  /** Credenciales y datos de cada red social */
  socialNetworks: z.array(socialNetworkSchema).optional(),
  /** Equipo responsable (jefe, director, coordinador, etc.) */
  team: z.array(teamMemberSchema).optional(),
  sections: z.array(socialAccountSectionSchema).default([]),
  checklist: z.array(z.string()).optional(),
  contacts: z.array(socialAccountContactSchema).optional(),
  hashtags: z.array(z.string()).optional(),
});

const PLATFORM_NAME: Record<z.infer<typeof socialNetworkSchema>["platform"], string> = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  X: "X",
  TIKTOK: "TikTok",
};

/**
 * Red tal como llega del navegador al guardar. No trae la contraseña guardada:
 * `newPassword` es una contraseña nueva; `passwordRef` pide conservar la que ya estaba.
 * El enlace del perfil solo se acepta con `https://` o `http://` (la lectura sigue siendo laxa
 * para no romper documentos viejos).
 */
export const socialNetworkInputSchema = z
  .object({
    platform: socialNetworkSchema.shape.platform,
    username: z.string().optional(),
    profileUrl: z.string().optional(),
    notes: z.string().optional(),
    passwordRef: z.string().max(64).optional(),
    newPassword: z.string().max(500).optional(),
  })
  .superRefine((network, ctx) => {
    const url = network.profileUrl?.trim();
    if (url && !isSafeProfileUrl(url)) {
      ctx.addIssue({
        code: "custom",
        path: ["profileUrl"],
        message: `El enlace del perfil de ${PLATFORM_NAME[network.platform]} tiene que empezar con https:// o http://.`,
      });
    }
  });

export const structuredSocialAccountDocInputSchema = structuredSocialAccountDocSchema.extend({
  socialNetworks: z.array(socialNetworkInputSchema).optional(),
});

export type StructuredSocialAccountDocInput = z.infer<typeof structuredSocialAccountDocInputSchema>;

export type StructuredSocialAccountDoc = z.infer<
  typeof structuredSocialAccountDocSchema
>;
export type SocialNetwork = z.infer<typeof socialNetworkSchema>;
export type TeamMember = z.infer<typeof teamMemberSchema>;
export type SocialAccountContact = z.infer<typeof socialAccountContactSchema>;

export const emptyStructuredSocialAccountDoc = (): StructuredSocialAccountDoc =>
  structuredSocialAccountDocSchema.parse({
    summary: "",
    highlights: [],
    sections: [],
  });

export function parseStructuredDoc(
  raw: unknown,
): StructuredSocialAccountDoc | null {
  const r = structuredSocialAccountDocSchema.safeParse(raw);
  return r.success ? r.data : null;
}
