import assert from "node:assert/strict";
import test from "node:test";

import {
  AREA_SUGGESTIONS,
  allocateAreaSlug,
  areaDeleteDecision,
  canManageAreaCatalog,
  parseAreaDraft,
  remainingSuggestions,
  toPublicAreaView,
} from "./catalog";

test("suggestion keeps its historical slug when the name changes before the first save", () => {
  const parsed = parseAreaDraft(
    { name: "Deportes", kind: "Secretaría", need: "deporte", summary: "", accountId: "", suggestionSlug: "deportes" },
    [],
    { takenSlugs: new Set(), accountIds: new Set() },
  );
  assert.equal(parsed.ok && parsed.value.slug, "deportes");
});

test("rename keeps the stored slug and a free name gets a unique slug", () => {
  const renamed = parseAreaDraft(
    { name: "Otro nombre", kind: "Secretaría", need: "deporte", summary: "", accountId: "", suggestionSlug: "" },
    [],
    { takenSlugs: new Set(["deportes"]), existingSlug: "deportes", accountIds: new Set() },
  );
  assert.equal(renamed.ok && renamed.value.slug, "deportes");
  assert.equal(allocateAreaSlug("Secretaría de Deportes", new Set(["deportes"])), "secretaria-de-deportes");
  assert.equal(allocateAreaSlug("Deportes", new Set(["deportes"])), "deportes-2");
});

test("one bad sede blocks the whole draft", () => {
  const parsed = parseAreaDraft(
    { name: "Deportes", kind: "Secretaría", need: "deporte", summary: "", accountId: "", suggestionSlug: "deportes" },
    [{ id: "", name: "", address: "", hours: "", latitude: "-29.4", longitude: "" }],
    { takenSlugs: new Set(), accountIds: new Set() },
  );
  assert.equal(parsed.ok, false);
  if (!parsed.ok) {
    assert.equal(parsed.errors["sedes.0.address"], "La dirección es obligatoria.");
    assert.match(parsed.errors["sedes.0.latitude"] ?? "", /latitud y longitud/);
  }
});

test("a second sede is rejected", () => {
  const parsed = parseAreaDraft(
    { name: "Deportes", kind: "Secretaría", need: "deporte", summary: "", accountId: "", suggestionSlug: "deportes" },
    [
      { id: "", name: "Central", address: "Av. Central 1", hours: "", latitude: "", longitude: "" },
      { id: "", name: "Anexo", address: "San Martín 100", hours: "", latitude: "", longitude: "" },
    ],
    { takenSlugs: new Set(), accountIds: new Set() },
  );
  assert.equal(parsed.ok, false);
  if (!parsed.ok) {
    assert.equal(parsed.errors.sedes, "Solo se puede cargar una sede.");
    assert.equal(parsed.error, "Solo se puede cargar una sede.");
  }
});

test("public view hides empty blocks and drops secrets", () => {
  const view = toPublicAreaView(
    { slug: "deportes", name: "Deportes", kind: "Secretaría", need: "deporte", summary: "  ", coverUrl: null },
    [{ name: "", address: "Av. Central 1", hours: "", latitude: null, longitude: null, sortOrder: 1 }],
    [{ platform: "INSTAGRAM", profileUrl: " https://instagram.com/deporte ", password: "secreto" } as { platform: string; profileUrl?: string }],
  );
  assert.equal(view.summary, null);
  assert.equal(view.coverUrl, null);
  assert.equal(view.social.length, 1);
  assert.equal(view.social[0].href, "https://instagram.com/deporte");
  assert.equal(JSON.stringify(view).includes("secreto"), false);
  const empty = toPublicAreaView(
    { slug: "deportes", name: "Deportes", kind: "Secretaría", need: "deporte", summary: "", coverUrl: null },
    [],
    [{ platform: "INSTAGRAM", profileUrl: "" }],
  );
  assert.deepEqual(empty.social, []);
  assert.deepEqual(empty.sedes, []);
});

test("unknown account id rejects the draft", () => {
  const parsed = parseAreaDraft(
    { name: "Deportes", kind: "Secretaría", need: "deporte", summary: "", accountId: "missing", suggestionSlug: "deportes" },
    [],
    { takenSlugs: new Set(), accountIds: new Set(["known"]) },
  );
  assert.equal(parsed.ok, false);
  if (!parsed.ok) assert.equal(parsed.errors.accountId, "Esa cuenta no existe.");
});

test("overlong fields reject the draft", () => {
  const parsed = parseAreaDraft(
    {
      name: "x".repeat(161),
      kind: "Secretaría",
      need: "deporte",
      summary: "y".repeat(2001),
      accountId: "",
      suggestionSlug: "",
    },
    [{ id: "", name: "n".repeat(121), address: "a".repeat(301), hours: "h".repeat(1001), latitude: "", longitude: "" }],
    { takenSlugs: new Set(), accountIds: new Set() },
  );
  assert.equal(parsed.ok, false);
  if (!parsed.ok) {
    assert.ok(parsed.errors.name);
    assert.ok(parsed.errors.summary);
    assert.ok(parsed.errors["sedes.0.name"]);
    assert.ok(parsed.errors["sedes.0.address"]);
    assert.ok(parsed.errors["sedes.0.hours"]);
  }
});

test("allocated slug suffix stays within eighty characters", () => {
  const base = "a".repeat(80);
  const allocated = allocateAreaSlug("a".repeat(120), new Set([base]));
  assert.equal(allocated.length, 80);
  assert.equal(allocated, `${"a".repeat(78)}-2`);
});

test("delete is refused while editorial rows remain and suggestions disappear once created", () => {
  assert.equal(areaDeleteDecision({ tramites: 0, destacados: 0, solicitudes: 0, eventos: 0 }).ok, true);
  assert.equal(areaDeleteDecision({ tramites: 0, destacados: 1, solicitudes: 0, eventos: 0 }).ok, false);
  assert.equal(areaDeleteDecision({ tramites: 0, destacados: 0, solicitudes: 1, eventos: 0 }).ok, false);
  assert.equal(areaDeleteDecision({ tramites: 0, destacados: 0, solicitudes: 0, eventos: 1 }).ok, false);
  assert.equal(canManageAreaCatalog("area"), false);
  assert.equal(canManageAreaCatalog("redes_sistemas"), false);
  assert.equal(canManageAreaCatalog("admin"), true);
  assert.equal(remainingSuggestions(new Set(["deportes"])).some((item) => item.slug === "deportes"), false);
  assert.equal(remainingSuggestions(new Set()).length, AREA_SUGGESTIONS.length);
});