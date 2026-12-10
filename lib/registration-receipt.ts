/** Same display code as the public receipt; keeps all 128 identifier bits. */
export function registrationCode(id: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return "";
  return `INS-${BigInt(`0x${id.replaceAll("-", "")}`).toString(36).toUpperCase().padStart(25, "0")}`;
}

export function registeredPersonName(fields: { name: string; label: string; type: string }[], answers: Record<string, string>): string {
  const field = fields.find(f => f.type === "text" &&
    (["nombre", "name", "nombre_apellido", "nombre_y_apellido"].includes(f.name) ||
      /^(nombre|nombre completo|nombre y apellido|apellido y nombre)$/i.test(f.label.trim())));
  return field ? (answers[field.name] ?? "").trim() : "";
}
