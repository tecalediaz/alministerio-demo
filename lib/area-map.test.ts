import assert from "node:assert/strict";
import test from "node:test";
const loaded = import("./area-map").catch(() => null);
test("map represents zero and refuses invalid coordinates", async () => {
  const lib = await loaded;
  assert.ok(lib, "map helper missing");
  assert.equal(new URL(lib.areaMapUrls(0,0)!.embed).searchParams.get("marker"),"0,0");
  for(const [lat,lng] of [[NaN,0],[0,Infinity],[91,0],[0,-181]]) assert.equal(lib.areaMapUrls(lat,lng),null);
  assert.ok(Math.abs(lib.parseCoordinate("29°25'58.9\"S")! + 29.4330277) < 0.00001);
  assert.ok(Math.abs(lib.parseCoordinate("66°51'35.7\"W")! + 66.8599166) < 0.00001);
  assert.equal(lib.parseCoordinate("-29.433"), -29.433);
  assert.equal(lib.parseCoordinate(""), null);
  assert.equal(lib.parseCoordinate("norte"), null);
});
