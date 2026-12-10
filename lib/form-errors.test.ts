import assert from "node:assert/strict";
import test from "node:test";
import nextConfig from "../next.config";
import { CARD_IMAGE_MAX_BYTES } from "./card-image";
import { formRequestError, programaSaveError } from "./form-errors";

test("middleware and actions accept a 20 MB cover plus multipart fields", () => {
  for (const limit of [nextConfig.experimental?.middlewareClientMaxBodySize, nextConfig.experimental?.serverActions?.bodySizeLimit]) {
    assert.equal(typeof limit, "string");
    assert.ok(parseInt(String(limit), 10) * 1024 * 1024 > CARD_IMAGE_MAX_BYTES + 1024 * 1024);
  }
});

test("request errors distinguish oversized, interrupted and failed connections without leaking details", () => {
  assert.match(formRequestError(new Error("Body exceeded 10mb limit")), /tamaño/);
  assert.match(formRequestError(new Error("Unexpected end of form")), /interrumpió/);
  assert.match(formRequestError(new TypeError("Failed to fetch")), /conexión/);
  assert.match(formRequestError(new Error("Internal Server Error secret=private")), /servidor/);
  assert.doesNotMatch(formRequestError(new Error("Internal Server Error secret=private")), /private/);
});

test("program save errors identify the failed service and recognize nested database causes", () => {
  assert.match(programaSaveError({ cause: { code: "42P01" } }, "database"), /estructura/);
  assert.match(programaSaveError({ cause: { code: "ECONNRESET" } }, "database"), /conectar.*base de datos/);
  assert.match(programaSaveError({ name: "AccessDenied" }, "image"), /permisos/);
  assert.match(programaSaveError(new Error("Almacenamiento R2 lleno (tope 10 GiB)."), "image"), /lleno/);
  assert.match(programaSaveError(new Error("secret query"), "database"), /base de datos/);
  assert.doesNotMatch(programaSaveError(new Error("secret query"), "database"), /secret/);
});
