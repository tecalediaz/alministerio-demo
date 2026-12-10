import assert from "node:assert/strict";
import { test } from "node:test";
import { copyWithFallback } from "./clipboard";

test("usa la copia alternativa cuando no hay API moderna", async () => {
  assert.equal(await copyWithFallback(null, () => true), true);
});

test("usa la copia alternativa si falla la API moderna", async () => {
  assert.equal(await copyWithFallback(async () => { throw new Error("blocked"); }, () => true), true);
});

test("informa fallo cuando ambos métodos de copia fallan", async () => {
  assert.equal(await copyWithFallback(null, () => false), false);
});

test("no queda esperando indefinidamente si la API moderna no responde", async () => {
  assert.equal(await copyWithFallback(() => new Promise<void>(() => undefined), () => true, 1), true);
});
