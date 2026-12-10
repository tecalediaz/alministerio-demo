import assert from "node:assert/strict";
import test from "node:test";
import { pathRequiresPermission, sessionMayAccessPath } from "../auth/route-access";
import { SEED_ROLE_PERMISSIONS } from "../auth/permissions-catalog";
import type { SessionPayload } from "../auth/session";
import { canDeleteMessages } from "./access";

function session(roleSlug: "admin" | "general" | "area" | "redes_sistemas"): SessionPayload {
  return { sub: "11111111-2222-4333-8444-555555555555", email: "test@example.com", roleId: "role", roleName: "Perfil", roleSlug, permissions: [...SEED_ROLE_PERMISSIONS[roleSlug]], permissionsVersion: 14, accessVersion: 1, areaMemberships: [] };
}

test("Mensajes is a Redes y sistemas permission, including detail routes", () => {
  assert.equal(pathRequiresPermission("/mensajes"), "route.messages");
  assert.equal(pathRequiresPermission("/mensajes/abc"), "route.messages");
  assert.equal(sessionMayAccessPath(session("general"), "/mensajes"), false);
  assert.equal(sessionMayAccessPath(session("redes_sistemas"), "/mensajes"), true);
  assert.equal(sessionMayAccessPath(session("admin"), "/mensajes/abc"), true);
  assert.equal(sessionMayAccessPath(session("area"), "/mensajes"), false);
});

test("Only administrators with message access can delete queries or replies", () => {
  assert.equal(canDeleteMessages(session("admin")), true);
  assert.equal(canDeleteMessages(session("general")), false);
  assert.equal(canDeleteMessages(session("redes_sistemas")), false);
  assert.equal(canDeleteMessages(session("area")), false);
  assert.equal(canDeleteMessages({ ...session("admin"), permissions: [] }), false);
  assert.equal(canDeleteMessages(null), false);
});
