import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPasswordOrDummy } from "./password";

test("sin usuario se compara contra el hash falso y nunca da true", async () => {
  assert.equal(await verifyPasswordOrDummy("cualquier-cosa", null), false);
  assert.equal(await verifyPasswordOrDummy("", undefined), false);
});

test("con usuario compara contra su hash", async () => {
  const hash = await hashPassword("clave-correcta");
  assert.equal(await verifyPasswordOrDummy("clave-correcta", hash), true);
  assert.equal(await verifyPasswordOrDummy("otra-clave", hash), false);
});
