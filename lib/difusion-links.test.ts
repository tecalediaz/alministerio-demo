import assert from "node:assert/strict";
import { test } from "node:test";
import { detectSocialPlatform } from "./difusion-links";

test("reconoce redes y sus dominios de enlaces cortos", () => {
  for (const [url, platform] of [
    ["https://www.instagram.com/p/abc", "instagram"],
    ["facebook.com/share/abc", "facebook"],
    ["https://fb.watch/abc", "facebook"],
    ["https://vm.tiktok.com/abc", "tiktok"],
    ["https://twitter.com/user/status/123", "x"],
    ["https://x.com/user/status/123", "x"],
  ]) assert.equal(detectSocialPlatform(url), platform);
});

test("no confunde URLs falsas o redes mencionadas dentro de otro dominio", () => {
  for (const url of ["texto", "https://instagram.com.ejemplo.com/p/abc", "https://example.com/?url=facebook.com", "javascript:alert(1)", "https://x.com@ejemplo.com/"]) {
    assert.equal(detectSocialPlatform(url), null);
  }
});
