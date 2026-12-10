import assert from "node:assert/strict";
import test from "node:test";
import { canDeletePrograma } from "./roles";

test("only an administrator with Programas access can delete a program", () => {
  assert.equal(canDeletePrograma(null), false);
  for (const roleSlug of ["redes_sistemas", "general", "area", "unknown", undefined]) {
    assert.equal(canDeletePrograma({ roleSlug, permissions: ["route.acreditacion"] }), false);
  }
  assert.equal(canDeletePrograma({ roleSlug: "admin", permissions: [] }), false);
  assert.equal(canDeletePrograma({ roleSlug: "admin", permissions: ["route.acreditacion"] }), true);
});
