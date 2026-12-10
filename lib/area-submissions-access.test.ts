import assert from "node:assert/strict";
import test from "node:test";
import { areaSubmissionsHref, areaSubmissionsPathSlug, canViewAreaSubmissions } from "./area-submissions-access";
import { APP_PERMISSIONS_EPOCH, SEED_ROLE_PERMISSIONS } from "./auth/permissions-catalog";
import { sessionMayAccessPath } from "./auth/route-access";
import type { SessionPayload } from "./auth/session";

const catalog = [{ slug: "deportes" }, { slug: "ninez" }];
const id = "6b9e4d2a-1c3f-4a5b-8c7d-9e0f1a2b3c4d";

const session = (roleSlug: "admin" | "general" | "area" | "redes_sistemas", slugs: string[] = []): SessionPayload => ({
  sub: "11111111-2222-4333-8444-555555555555", email: "persona@example.com", roleId: "role", roleSlug,
  roleName: "Perfil", permissions: [...SEED_ROLE_PERMISSIONS[roleSlug]], permissionsVersion: APP_PERMISSIONS_EPOCH, accessVersion: 2,
  areaMemberships: slugs.map((areaSlug) => ({ areaSlug, canManageTramites: false })),
});

test("Administración consulta las solicitudes de todas las áreas", () => {
  const admin = session("admin");
  assert.equal(canViewAreaSubmissions(admin, "deportes", catalog), true);
  assert.equal(canViewAreaSubmissions(admin, "ninez", catalog), true);
  assert.equal(sessionMayAccessPath(admin, `/areas/ninez/solicitudes/${id}`), true);
});

test("responsables y Comunicación solo consultan sus áreas asignadas", () => {
  for (const role of ["area", "general"] as const) {
    const assigned = session(role, ["deportes"]);
    assert.equal(canViewAreaSubmissions(assigned, "deportes", catalog), true, role);
    assert.equal(canViewAreaSubmissions(assigned, "ninez", catalog), false, role);
    assert.equal(sessionMayAccessPath(assigned, "/areas/deportes/solicitudes"), true, role);
    assert.equal(sessionMayAccessPath(assigned, `/areas/deportes/solicitudes/${id}`), true, role);
    assert.equal(sessionMayAccessPath(assigned, `/areas/ninez/solicitudes/${id}`), false, role);
    // El resto de Página Web sigue cerrado.
    assert.equal(sessionMayAccessPath(assigned, "/areas/deportes/tramites"), false, role);
    assert.equal(sessionMayAccessPath(assigned, `/tramites/${id}`), false, role);
    assert.equal(canViewAreaSubmissions(session(role), "deportes", catalog), false, role);
  }
});

test("Redes y sistemas no consulta solicitudes", () => {
  const networks = session("redes_sistemas", ["deportes"]);
  assert.equal(canViewAreaSubmissions(networks, "deportes", catalog), false);
  assert.equal(sessionMayAccessPath(networks, "/areas/deportes/solicitudes"), false);
});

test("áreas inexistentes, General y sin sesión quedan afuera", () => {
  const assigned = session("area", ["deportes", "general"]);
  assert.equal(canViewAreaSubmissions(assigned, "general", catalog), false);
  assert.equal(canViewAreaSubmissions(session("admin"), "inexistente", catalog), false);
  assert.equal(canViewAreaSubmissions(null, "deportes", catalog), false);
});

test("rutas de consulta", () => {
  assert.equal(areaSubmissionsPathSlug("/areas/deportes/solicitudes"), "deportes");
  assert.equal(areaSubmissionsPathSlug(`/areas/deportes/solicitudes/${id}`), "deportes");
  assert.equal(areaSubmissionsPathSlug("/areas/deportes/solicitudes/a/b"), null);
  assert.equal(areaSubmissionsPathSlug("/areas/deportes/tramites"), null);
  assert.equal(areaSubmissionsHref("deportes", id), `/areas/deportes/solicitudes/${id}`);
});
