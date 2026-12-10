import assert from "node:assert/strict";
import test from "node:test";

import { areaTestSession } from "@/lib/test-fixtures/area-session";
import { sessionMayAccessPath } from "@/lib/auth/route-access";
import { APP_PERMISSIONS_EPOCH, SEED_ROLE_PERMISSIONS } from "@/lib/auth/permissions-catalog";

test("only catalog managers open organizacion", () => {
  assert.equal(sessionMayAccessPath(areaTestSession("admin"), "/organizacion"), true);
  assert.equal(sessionMayAccessPath(areaTestSession("redes_sistemas"), "/organizacion/nueva"), false);
  assert.equal(sessionMayAccessPath(areaTestSession("area"), "/organizacion"), false);
  assert.equal(sessionMayAccessPath(areaTestSession("general"), "/organizacion/nueva"), false);
  assert.equal(SEED_ROLE_PERMISSIONS.admin.includes("areas.manage"), true);
  assert.equal(SEED_ROLE_PERMISSIONS.redes_sistemas.includes("areas.manage"), false);
  assert.equal(SEED_ROLE_PERMISSIONS.area.includes("areas.manage"), false);
  assert.equal(APP_PERMISSIONS_EPOCH, 20);
});
