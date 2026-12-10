import {
  emptyStructuredSocialAccountDoc,
  parseStructuredDoc,
  structuredSocialAccountDocSchema,
  type StructuredSocialAccountDoc,
} from "@/lib/social-account-doc/schema";

function fallbackStructuredFromRaw(
  accountName: string,
  rawInput: string,
): StructuredSocialAccountDoc {
  const base = emptyStructuredSocialAccountDoc();
  const raw = rawInput.trim();
  return {
    ...base,
    summary: raw
      ? `Documentación en borrador para «${accountName}». Completá los datos en la vista tabular.`
      : `Aún no hay contenido para «${accountName}».`,
    sections: raw
      ? [
          {
            id: "notas-originales",
            title: "Notas originales",
            bodyMarkdown: raw,
          },
        ]
      : [],
  };
}

export function coerceDisplayDoc(
  accountName: string,
  rawInput: string | null,
  structuredDoc: unknown,
): StructuredSocialAccountDoc {
  const parsed = parseStructuredDoc(structuredDoc);
  if (parsed && (parsed.summary.trim() || parsed.sections.length > 0)) {
    return structuredSocialAccountDocSchema.parse(parsed);
  }
  return fallbackStructuredFromRaw(accountName, rawInput ?? "");
}
