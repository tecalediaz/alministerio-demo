import assert from "node:assert/strict";
import test from "node:test";
import { cardImageError } from "./card-image";
import { GESTION_IMAGE_MAX_BYTES } from "./gestiones";
import { TRAMITE_IMAGE_MAX_BYTES } from "./site-tramites";

test("rejects unsupported and oversized covers before replacing the selected image", () => {
  const limit = 20 * 1024 * 1024;
  assert.equal(GESTION_IMAGE_MAX_BYTES, limit);
  assert.equal(TRAMITE_IMAGE_MAX_BYTES, limit);
  for (const type of ["image/jpeg", "image/png", "image/webp"]) {
    assert.equal(cardImageError({ type, size: limit }), null);
  }
  assert.ok(cardImageError({ type: "image/png", size: limit + 1 }));
  assert.ok(cardImageError({ type: "image/svg+xml", size: 100 }));
  assert.ok(cardImageError({ type: "application/pdf", size: 100 }));
  assert.ok(cardImageError({ type: "image/jpeg", size: 0 }));
});
