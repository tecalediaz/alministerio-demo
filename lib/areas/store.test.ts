import assert from "node:assert/strict";
import test from "node:test";

import { areaWritePlan } from "./store";

test("save replaces only the sedes omitted from the draft", () => {
  assert.deepEqual(areaWritePlan(["a", "b"], [{ id: "b" }, { id: null }]), { deleteIds: ["a"], upserts: 2 });
});
