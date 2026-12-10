export type CsvMessage = {
  code: string; area: string; account: string; platform: string; username: string;
  message: string; status: string; officialInfo: string; reply: string; createdAt: string;
};

function cell(value: string): string {
  const safe = /^[\s\u0000-\u001f]*[=+\-@]/u.test(value) ? `'${value}` : value;
  return /[",\r\n]/u.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toMessagesCsv(rows: CsvMessage[]): string {
  const columns: (keyof CsvMessage)[] = ["code", "area", "account", "platform", "username", "message", "status", "officialInfo", "reply", "createdAt"];
  const header = ["Caso", "Área", "Cuenta", "Red social", "Usuario", "Consulta", "Estado", "Información del funcionario", "Respuesta", "Fecha de carga"];
  return `\uFEFF${header.map(cell).join(",")}\r\n${rows.map((row) => columns.map((key) => cell(row[key])).join(",")).join("\r\n")}${rows.length ? "\r\n" : ""}`;
}
