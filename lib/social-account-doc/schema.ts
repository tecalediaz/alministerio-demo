import { z } from "zod";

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
