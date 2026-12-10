import assert from "node:assert/strict";
import test from "node:test";
import * as access from "./area-access";
import { parseUserAccess } from "./user-access-input";
import { parseSessionClaims } from "./session-claims";
import { APP_PERMISSIONS_EPOCH } from "./permissions-catalog";
import { sessionMayAccessPath } from "./route-access";

const catalog = [{ slug: "deportes", name: "Deportes" }, { slug: "ninez", name: "Niñez" }];
const member = { areaSlug: "deportes", canManageTramites: true, canManageContent: false };
test("content permission is independent and scoped", () => {
  assert.equal(typeof access.canManageAreaContent, "function");
  assert.equal(access.canManageAreaContent({ roleSlug: "area", areaMemberships: [member] }, "deportes", catalog), false);
  const authorized = { roleSlug: "area", areaMemberships: [{ ...member, canManageContent: true }] };
  assert.equal(access.canManageAreaContent(authorized, "deportes", catalog), true);
  assert.equal(access.canManageAreaContent(authorized, "ninez", catalog), false);
  assert.equal(access.canManageAreaContent({ ...authorized, roleSlug: "general" }, "deportes", catalog), false);
  for (const roleSlug of ["admin", "redes_sistemas"]) {
    assert.equal(access.canManageAreaContent({ roleSlug, areaMemberships: [] }, "deportes", catalog), true);
    assert.equal(access.canManageAreaContent({ roleSlug, areaMemberships: [] }, "unknown", catalog), false);
  }
});
test("editorial assignment requires selected area and responsible role", () => {
  const data = new FormData(); data.set("appRole", "area"); data.set("areaSlugs", "deportes");
  data.set("contentAreaSlugs", "ninez"); assert.equal(parseUserAccess(data).ok, false);
  data.set("contentAreaSlugs", "deportes");
  assert.deepEqual(parseUserAccess(data), { ok: true, appRole: "area", areaMemberships: [{ areaSlug: "deportes", canManageTramites: true, canManageContent: true }] });
  data.set("appRole", "general"); assert.equal(parseUserAccess(data).ok, false);
});
test("old claims deny editorial access; malformed values cannot grant it", () => {
  const claims = { sub: "actor", email: "actor@example.org", roleId: "role", roleName: "Área", roleSlug: "area", permV: APP_PERMISSIONS_EPOCH, accessV: 1, permissions: ["route.areas"], areaMemberships: [{ areaSlug: "deportes", canManageTramites: true }] };
  const old = parseSessionClaims(claims);
  assert.equal(old?.areaMemberships[0].canManageContent, false);
  assert.equal(sessionMayAccessPath(old, "/areas/deportes/contenido"), false);
  for (const value of ["true", null, {}, 1]) assert.equal(parseSessionClaims({ ...claims, areaMemberships: [{ ...member, canManageContent: value }] }), null);
});
test("one canonical editorial flag controls both editors", () => {
  const s = {roleSlug:'area',areaMemberships:[{areaSlug:'deportes',canManageTramites:false,canManageContent:true},{areaSlug:'ninez',canManageTramites:true,canManageContent:false}]};
  assert.equal(access.canManageAreaTramites(s,'deportes',catalog),true);
  assert.equal(access.canManageAreaTramites(s,'ninez',catalog),false);
});
