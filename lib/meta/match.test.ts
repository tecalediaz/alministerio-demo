import assert from "node:assert/strict";
import test from "node:test";
import { matchPageToAccount } from "./match";

const cuentas = [
  { id: "feria", name: "Feria de Economía Social", networks: [{ platform: "INSTAGRAM", username: "@FeriaLosAromos" }, { platform: "FACEBOOK", username: "Feria Los Aromos" }] },
  { id: "disc", name: "Discapacidad", networks: [{ platform: "INSTAGRAM", profileUrl: "https://www.instagram.com/discapacidad.lr/" }] },
  { id: "dep", name: "Deportes", networks: [] },
];

test("asocia por el usuario de Instagram, sin importar @ ni mayúsculas", () => assert.equal(matchPageToAccount({ name: "X", igUsername: "ferialosaromos" }, cuentas), "feria"));
test("asocia por el enlace del perfil de Instagram", () => assert.equal(matchPageToAccount({ name: "X", igUsername: "discapacidad.lr" }, cuentas), "disc"));
test("sin Instagram, asocia por el nombre de la Página sin tildes", () => assert.equal(matchPageToAccount({ name: "deportes", igUsername: null }, cuentas), "dep"));
test("también por el usuario de Facebook de la cuenta", () => assert.equal(matchPageToAccount({ name: "Feria Los Aromos", igUsername: null }, cuentas), "feria"));
test("si coincide con dos cuentas o con ninguna, no elige", () => {
  assert.equal(matchPageToAccount({ name: "Deportes", igUsername: null }, [...cuentas, { id: "dep2", name: "Deportes", networks: [] }]), null);
  assert.equal(matchPageToAccount({ name: "Turismo", igUsername: "turismo" }, cuentas), null);
});
test("dos cuentas con el mismo usuario de Instagram es ambiguo", () => {
  const dos = [...cuentas, { id: "feria2", name: "Otra", networks: [{ platform: "INSTAGRAM", username: "FeriaLosAromos" }] }];
  assert.equal(matchPageToAccount({ name: "Otra", igUsername: "ferialosaromos" }, dos), null);
});
test("un usuario de Instagram sin cuenta pasa a buscar por el nombre", () => {
  assert.equal(matchPageToAccount({ name: "Deportes", igUsername: "nadie" }, cuentas), "dep");
});
test("el nombre se compara sin tildes", () => {
  assert.equal(matchPageToAccount({ name: "Economia social", igUsername: null }, [{ id: "eco", name: "Economía Social", networks: [] }]), "eco");
});
test("un enlace de otro sitio no cuenta como usuario de Instagram", () => {
  const otra = [{ id: "x", name: "Otra", networks: [{ platform: "INSTAGRAM", profileUrl: "https://example.com/ferialosaromos" }] }];
  assert.equal(matchPageToAccount({ name: "Nada", igUsername: "ferialosaromos" }, otra), null);
});
