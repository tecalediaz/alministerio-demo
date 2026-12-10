import assert from "node:assert/strict";
import test from "node:test";
import { APP_PERMISSIONS_EPOCH, normalizeAppRole, SEED_ROLE_PERMISSIONS } from "./permissions-catalog";
import { canAccessArea, canManageAreaTramites, defaultSessionPath, effectiveAreaSlug } from "./area-access";
import { AREA_SUGGESTIONS } from "../areas/catalog";
import { sessionMayAccessPath, safeSessionNextPath } from "./route-access";
import { parseUserAccess } from "./user-access-input";
import { sessionAccessIsCurrent } from "./session-access-version";
import { parseSessionClaims } from "./session-claims";
import type { SessionPayload } from "./session";

const catalog = AREA_SUGGESTIONS.map(({ slug, name }) => ({ slug, name }));

const session = (roleSlug: "admin" | "general" | "area" | "redes_sistemas", areaMemberships: SessionPayload["areaMemberships"] = []): SessionPayload => ({
  sub: "11111111-2222-4333-8444-555555555555", email: "persona@example.com", roleId: "role", roleSlug,
  roleName: "Perfil", permissions: [...SEED_ROLE_PERMISSIONS[roleSlug]], permissionsVersion: APP_PERMISSIONS_EPOCH, accessVersion: 2, areaMemberships,
});

test("unknown roles cannot inherit Comunicación access", () => {
  assert.equal(normalizeAppRole("redes"), null);
  assert.equal(normalizeAppRole("unexpected"), null);
  assert.equal(normalizeAppRole("area"), "area");
});

test("area access and training are scoped to assigned areas", () => {
  const responsible = session("area", [{ areaSlug: "deportes", canManageTramites: false }, { areaSlug: "ninez", canManageTramites: true, canManageContent: true }]);
  assert.equal(effectiveAreaSlug("general"), null);
  assert.equal(canAccessArea(responsible, "deportes", catalog), true);
  assert.equal(canAccessArea(responsible, "discapacidad", catalog), false);
  assert.equal(canManageAreaTramites(responsible, "deportes", catalog), false);
  assert.equal(canManageAreaTramites(responsible, "ninez", catalog), true);
  assert.equal(canManageAreaTramites(session("admin"), "unknown", catalog), false);
  assert.equal(canAccessArea(session("general"), "deportes", catalog), false);
  assert.equal(canManageAreaTramites(session("general"), "deportes", catalog), false);
  assert.equal(canAccessArea(session("general", [{ areaSlug: "deportes", canManageTramites: true, canManageContent: true }]), "deportes", catalog), true);
  assert.equal(canAccessArea(session("area", [{ areaSlug: "atencion-sede", canManageTramites: true, canManageContent: true }]), "general", catalog), false);
});

test("area landing page points to its sole membership or area selector", () => {
  assert.equal(defaultSessionPath(session("area", [{ areaSlug: "deportes", canManageTramites: false }])), "/");
  assert.equal(defaultSessionPath(session("area")), "/");
  assert.equal(defaultSessionPath(session("general")), "/");
});

test("area navigation denies team tools and unassigned private results", () => {
  const responsible = session("area", [{ areaSlug: "deportes", canManageTramites: true, canManageContent: true }]);
  for (const path of ["/accounts", "/difusion", "/gestiones", "/acreditacion", "/users", "/areas/ninez/solicitudes/id", "/areas/ninez/solicitudes", "/tramites/nuevo", "/pagina/tramites", "/pagina/destacados", "/pagina/programas", "/tramites", "/organizacion", "/unknown"]) {
    assert.equal(sessionMayAccessPath(responsible, path), false, path);
  }
  // Excepción: consulta de solicitudes de sus áreas.
  assert.equal(sessionMayAccessPath(responsible, "/areas/deportes/solicitudes"), true);
  assert.equal(sessionMayAccessPath(responsible, "/areas/deportes/solicitudes/id"), true);
});

test("trámite results and historical detail require the assigned area, including for Comunicación", () => {
  for (const role of ["area", "general"] as const) {
    const assigned = session(role, [{ areaSlug: "deportes", canManageTramites: false }]);
    for (const suffix of ["tramites/003be327-1a78-4aac-809c-399cf1e54cba", "solicitudes/003be327-1a78-4aac-809c-399cf1e54cba"]) {
      assert.equal(sessionMayAccessPath(assigned, `/areas/deportes/${suffix}`), suffix.startsWith("solicitudes/"));
      assert.equal(sessionMayAccessPath(assigned, `/areas/ninez/${suffix}`), false);
      assert.equal(sessionMayAccessPath(session(role), `/areas/deportes/${suffix}`), false);
      assert.equal(sessionMayAccessPath(session("admin"), `/areas/deportes/${suffix}`), true);
    }
    assert.equal(canManageAreaTramites(assigned, "deportes", catalog), false);
  }
});

test("login returns only to an authorized internal destination", () => {
  const responsible = session("area", [{ areaSlug: "deportes", canManageTramites: false }]);
  assert.equal(safeSessionNextPath(responsible, "/areas/deportes/solicitudes/id?desde=correo"), "/areas/deportes/solicitudes/id?desde=correo");
  assert.equal(safeSessionNextPath(responsible, "/areas/ninez/solicitudes/id"), "/");
  for (const path of ["https://evil.example", "//evil.example", "/\\evil.example", "/%2f%2fevil.example", "/areas/ninez", "/login"]) {
    assert.equal(safeSessionNextPath(responsible, path), "/", path);
  }
});

test("approval requires explicit valid profile and area membership", () => {
  const fd = new FormData();
  assert.equal(parseUserAccess(fd).ok, false);
  fd.set("appRole", "area");
  assert.equal(parseUserAccess(fd).ok, false);
  fd.append("areaSlugs", "general");
  assert.equal(parseUserAccess(fd).ok, false);
  fd.set("areaSlugs", "deportes");
  fd.append("trainedAreaSlugs", "ninez");
  assert.equal(parseUserAccess(fd).ok, false);
  fd.set("trainedAreaSlugs", "deportes");
  fd.set("contentAreaSlugs", "deportes");
  assert.deepEqual(parseUserAccess(fd), { ok: true, appRole: "area", areaMemberships: [{ areaSlug: "deportes", canManageTramites: true, canManageContent: true }] });
});

test("changing access version revokes an otherwise unchanged session", () => {
  const payload = session("area");
  assert.equal(sessionAccessIsCurrent(payload, { appRole: "area", registrationStatus: "approved", accessVersion: 2 }), true);
  assert.equal(sessionAccessIsCurrent(payload, { appRole: "area", registrationStatus: "approved", accessVersion: 3 }), false);
  assert.equal(sessionAccessIsCurrent(payload, { appRole: "unknown", registrationStatus: "approved", accessVersion: 2 }), false);
});

test("session claims reject old or malformed membership and version claims", () => {
  const claims = { ...session("area", [{ areaSlug: "deportes", canManageTramites: false }]), permV: 14, accessV: 2 };
  assert.equal(parseSessionClaims(claims)?.accessVersion, 2);
  assert.equal(parseSessionClaims({ ...claims, accessV: undefined }), null);
  assert.equal(parseSessionClaims({ ...claims, roleSlug: "unknown" }), null);
  assert.equal(parseSessionClaims({ ...claims, areaMemberships: [] }), null);
  assert.equal(parseSessionClaims({ ...claims, areaMemberships: [{ areaSlug: "general", canManageTramites: true, canManageContent: true }] }), null);
  assert.equal(parseSessionClaims({ ...claims, areaMemberships: [{ areaSlug: "deportes", canManageTramites: "true" }] }), null);
});

test("Comunicación only accesses home, calendar and assigned areas", () => {
  const communication = session("general", [{ areaSlug: "deportes", canManageTramites: true, canManageContent: true }]);
  for (const path of ["/", "/al-calendario"]) {
    assert.equal(sessionMayAccessPath(communication, path), true, path);
  }
  for (const path of ["/accounts", "/accounts/new", "/accounts/tabla", "/mensajes", "/difusion", "/gestiones", "/tramites/nuevo", "/acreditacion", "/users", "/avisos", "/areas", "/areas/ninez/solicitudes/id", "/pagina/tramites", "/pagina/destacados", "/pagina/programas", "/organizacion", "/unknown"]) {
    assert.equal(sessionMayAccessPath(communication, path), false, path);
    assert.equal(safeSessionNextPath(communication, path), "/", path);
  }
  assert.equal(canManageAreaTramites(communication, "deportes", catalog), false);
  // Consulta de solicitudes de sus áreas asignadas, igual que un responsable.
  assert.equal(sessionMayAccessPath(communication, "/areas/deportes/solicitudes/id"), true);
});

test("Redes y sistemas accesses all operational sections and areas, without user administration", () => {
  const networks = session("redes_sistemas");
  assert.equal(normalizeAppRole("redes_sistemas"), "redes_sistemas");
  for (const path of ["/", "/al-calendario", "/accounts", "/accounts/new", "/accounts/tabla", "/mensajes", "/difusion"]) {
    assert.equal(sessionMayAccessPath(networks, path), true, path);
  }
  for (const path of ["/users", "/avisos", "/unknown", "/areas", "/areas/deportes/solicitudes/id", "/areas/ninez", "/areas/unknown", "/gestiones", "/tramites/nuevo", "/acreditacion", "/pagina/tramites", "/pagina/destacados", "/pagina/programas", "/pagina/sede", "/organizacion", "/organizacion/nueva"]) {
    assert.equal(sessionMayAccessPath(networks, path), false, path);
  }
  assert.equal(canManageAreaTramites(networks, "deportes", catalog), true);
  assert.equal(canManageAreaTramites(networks, "unknown", catalog), false);
  const fd = new FormData(); fd.set("appRole", "redes_sistemas");
  assert.deepEqual(parseUserAccess(fd), { ok: true, appRole: "redes_sistemas", areaMemberships: [] });
  assert.equal(sessionAccessIsCurrent({ ...session("general"), permissionsVersion: APP_PERMISSIONS_EPOCH - 1 }, { appRole: "general", registrationStatus: "approved", accessVersion: 2 }), false);
});

test("only Administración opens the Meta connection screen; both keep Mensajes", () => {
  const admin = session("admin");
  const networks = session("redes_sistemas");
  assert.equal(sessionMayAccessPath(admin, "/mensajes/conexion"), true);
  assert.equal(sessionMayAccessPath(networks, "/mensajes/conexion"), false);
  assert.equal(sessionMayAccessPath(admin, "/mensajes"), true);
  assert.equal(sessionMayAccessPath(networks, "/mensajes"), true);
  for (const role of ["general", "area"] as const) {
    assert.equal(sessionMayAccessPath(session(role), "/mensajes/conexion"), false, role);
  }
});
