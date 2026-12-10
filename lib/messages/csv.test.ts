import assert from "node:assert/strict";
import test from "node:test";
import { toMessagesCsv } from "./csv";

test("CSV conserva saltos y neutraliza fórmulas pegadas desde redes", () => {
  const csv = toMessagesCsv([{ code: "M-1", area: "Deportes", account: "Cuenta", platform: "Instagram", username: "@ana", message: '=HYPERLINK("https://evil")\nsegunda línea', status: "Nueva", officialInfo: "", reply: "", createdAt: "2026-09-29" }]);
  assert.match(csv, /"'=HYPERLINK\(""https:\/\/evil""\)\nsegunda línea"/);
  assert.match(csv, /M-1,Deportes,Cuenta/);
});
