import assert from "node:assert/strict";
import test from "node:test";

import { AREA_SUGGESTIONS, areaDeleteDecision, type AreaDeleteCounts, type AreaDraft } from "./catalog";
import type { AreaStore } from "./store";
import { deleteAreaCatalog, saveAreaCatalog } from "./actions-core";

const deportes = AREA_SUGGESTIONS.find((item) => item.slug === "deportes")!;

function validDraft(): AreaDraft {
  return {
    name: deportes.name,
    kind: deportes.kind,
    need: deportes.need,
    summary: "",
    accountId: "",
    suggestionSlug: deportes.slug,
  };
}

function fakeStore(
  onWrite: () => void,
  counts: AreaDeleteCounts = { tramites: 0, destacados: 0, solicitudes: 0, eventos: 0 },
): AreaStore {
  return {
    async listAreas() {
      return [];
    },
    async getArea() {
      return {
        area: {
          id: "id",
          slug: "deportes",
          name: deportes.name,
          kind: deportes.kind,
          need: deportes.need,
          summary: "",
          coverUrl: null,
          coverKey: null,
          accountId: null,
        },
        sedes: [],
      };
    },
    async listAccountOptions() {
      return [];
    },
    async countsForSlug() {
      return counts;
    },
    async save() {
      onWrite();
      return { id: "id" };
    },
    async deleteArea() {
      onWrite();
    },
  };
}

test("a responsible cannot save or delete", async () => {
  let writes = 0;
  const store = fakeStore(() => { writes += 1; });
  const saved = await saveAreaCatalog({ roleSlug: "area" }, validDraft(), [], { store, accountIds: new Set(), takenSlugs: new Set() });
  const networks = await saveAreaCatalog({ roleSlug: "redes_sistemas" }, validDraft(), [], { store, accountIds: new Set(), takenSlugs: new Set() });
  const removed = await deleteAreaCatalog({ roleSlug: "general" }, "id", { store });
  assert.equal(saved.ok, false);
  assert.equal(networks.ok, false);
  assert.equal(removed.ok, false);
  assert.equal(writes, 0);
});

test("invalid sede does not open the store write", async () => {
  let writes = 0;
  const store = fakeStore(() => { writes += 1; });
  const saved = await saveAreaCatalog({ roleSlug: "admin" }, validDraft(), [
    { id: "", name: "", address: "", hours: "", latitude: "", longitude: "" },
  ], { store, accountIds: new Set(), takenSlugs: new Set() });
  assert.equal(saved.ok, false);
  assert.equal(writes, 0);
});

test("archived tramite blocks delete before any store delete", async () => {
  let deleted = 0;
  const store = fakeStore(() => { deleted += 1; }, { tramites: 1, destacados: 0, solicitudes: 0, eventos: 0 });
  const removed = await deleteAreaCatalog({ roleSlug: "admin" }, "id", { store });
  assert.equal(removed.ok, false);
  assert.match(removed.ok ? "" : removed.error, /Página Web/);
  assert.equal(deleted, 0);
});

test("calendar events and received submissions also block delete", async () => {
  let deleted = 0;
  const withEvents = await deleteAreaCatalog({ roleSlug: "admin" }, "id", { store: fakeStore(() => { deleted += 1; }, { tramites: 0, destacados: 0, solicitudes: 0, eventos: 2 }) });
  const withSubmissions = await deleteAreaCatalog({ roleSlug: "admin" }, "id", { store: fakeStore(() => { deleted += 1; }, { tramites: 0, destacados: 0, solicitudes: 3, eventos: 0 }) });
  assert.match(withEvents.ok ? "" : withEvents.error, /2 eventos en la Agenda/);
  assert.match(withSubmissions.ok ? "" : withSubmissions.error, /3 solicitudes/);
  assert.equal(deleted, 0);
});

test("empty area deletes and returns its cover key", async () => {
  const removed = await deleteAreaCatalog({ roleSlug: "admin" }, "id", { store: fakeStore(() => {}) });
  assert.deepEqual(removed, { ok: true, coverKey: null });
});

test("delete decision lists everything to move", () => {
  const decision = areaDeleteDecision({ tramites: 1, destacados: 2, solicitudes: 0, eventos: 1 });
  assert.equal(decision.ok, false);
  const error = decision.ok ? "" : decision.error;
  assert.match(error, /1 trámite \(contando los eliminados\) y 2 destacados/);
  assert.match(error, /1 evento en la Agenda/);
});
