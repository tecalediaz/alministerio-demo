import assert from "node:assert/strict";
import test from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  canMoveTramite,
  manageableTramiteAreas,
  manageableLiveTramiteWhere,
  manageableTramiteWhere,
  normalizeTramiteNotificationEmail,
  tramitePublicationError,
  type TramiteManagementSession,
} from "./tramite-management";

const catalog = [
  { slug: "general", name: "Todo el ministerio", need: "territorio" },
  { slug: "deportes", name: "Deportes", need: "deporte" },
  { slug: "ninez", name: "Niñez", need: "infancias" },
  { slug: "atencion-sede", name: "Atención en sede", need: "territorio" },
];
const areaSession: TramiteManagementSession & { sub: string; accessVersion: number } = {
  sub: "797e8ba8-e8d4-4c4f-a5dc-0c39e5d25f8b", accessVersion: 3,
  roleSlug: "area",
  areaMemberships: [
    { areaSlug: "deportes", canManageTramites: true, canManageContent: true },
    { areaSlug: "ninez", canManageTramites: false },
    { areaSlug: "no-existe", canManageTramites: true, canManageContent: true },
  ],
};
const field = {
  id: "dni",
  name: "dni",
  label: "DNI",
  type: "dni",
  required: true,
};
const publishable = {
  kind: "form",
  archivedAt: null,
  notificationEmail: "resultados@example.org",
  formFields: [field],
};

test("a trained area only receives its authorized creation options", () => {
  assert.deepEqual(manageableTramiteAreas(areaSession, catalog).map((a) => a.slug), ["deportes"]);
  assert.equal(canMoveTramite(areaSession, "ninez", "deportes", catalog), false);
  assert.equal(canMoveTramite(areaSession, "deportes", "ninez", catalog), false);
  assert.equal(canMoveTramite(areaSession, "deportes", "deportes", catalog), true);
});

test("admin and Redes y sistemas can move between known areas but not unknown ones", () => {
  for (const roleSlug of ["admin", "redes_sistemas"]) {
    const session = { roleSlug, areaMemberships: [] };
    assert.equal(canMoveTramite(session, "deportes", "ninez", catalog), true);
    assert.equal(canMoveTramite(session, "inventada", "deportes", catalog), false);
    assert.equal(canMoveTramite(session, "deportes", "inventada", catalog), false);
  }
});

test("Comunicación cannot manage or move trámites even with assigned training", () => {
  const session = { roleSlug: "general", areaMemberships: [{ areaSlug: "deportes", canManageTramites: true, canManageContent: true }] };
  assert.deepEqual(manageableTramiteAreas(session, catalog), []);
  assert.equal(canMoveTramite(session, "deportes", "deportes", catalog), false);
});

test("legacy general trámites stay closed and are not a creation option", () => {
  const session = {
    roleSlug: "area",
    areaMemberships: [{ areaSlug: "atencion-sede", canManageTramites: true, canManageContent: true }],
  };
  const admin = { roleSlug: "admin", areaMemberships: [] };
  assert.deepEqual(manageableTramiteAreas(session, catalog).map((a) => a.slug), ["atencion-sede"]);
  assert.equal(manageableTramiteAreas(admin, catalog).some((a) => a.slug === "general"), false);
  assert.equal(canMoveTramite(session, "general", "atencion-sede", catalog), false);
  assert.equal(canMoveTramite(admin, "general", "atencion-sede", catalog), false);
  assert.equal(canMoveTramite(areaSession, "general", "deportes", catalog), false);
});

test("notification email permits an empty draft and accepts only one valid address", () => {
  assert.equal(normalizeTramiteNotificationEmail(""), null);
  assert.equal(normalizeTramiteNotificationEmail("  avisos@example.org  "), "avisos@example.org");
  assert.throws(() => normalizeTramiteNotificationEmail("a@example.org,b@example.org"));
  assert.throws(() => normalizeTramiteNotificationEmail("sin-correo"));
});

test("publishing a form requires a notification email and usable fields", () => {
  assert.equal(tramitePublicationError(publishable), null);
  assert.ok(tramitePublicationError({ ...publishable, notificationEmail: null }));
  assert.ok(tramitePublicationError({ ...publishable, notificationEmail: "invalid" }));
  assert.ok(tramitePublicationError({ ...publishable, notificationEmail: "   " }));
  assert.ok(tramitePublicationError({ ...publishable, formFields: [] }));
  assert.ok(tramitePublicationError({ ...publishable, formFields: [{ label: "Malformed" }] }));
});

test("SQL used by lists and mutations excludes other areas, payments and archives", () => {
  const dialect = new PgDialect();
  const query = dialect.sqlToQuery(manageableLiveTramiteWhere(areaSession, catalog)!);
  assert.deepEqual(query.params, ["form", "inscripcion", "turnos", "documentos", "deportes", areaSession.sub, "area", 3, "area", areaSession.sub]);
  assert.match(query.sql, /"kind" in/);
  assert.match(query.sql, /"archived_at" is null/);
  assert.match(query.sql, /"deleted_at" is null/);
  const history = dialect.sqlToQuery(manageableTramiteWhere(areaSession, catalog)!);
  assert.doesNotMatch(history.sql, /"deleted_at" is null/);
  assert.deepEqual(history.params, query.params);
  assert.match(query.sql, /"area_slug" in \(\$5\)/);
  assert.match(query.sql, /actor\.access_version = \$8/);

  const denied = dialect.sqlToQuery(manageableLiveTramiteWhere({
    sub: areaSession.sub, accessVersion: 3,
    roleSlug: "area",
    areaMemberships: [{ areaSlug: "ninez", canManageTramites: false }],
  }, catalog)!);
  assert.deepEqual(denied.params, ["form", "inscripcion", "turnos", "documentos", areaSession.sub, "area", 3, "area", areaSession.sub]);
  assert.match(denied.sql, /and false/);
});

test("archived forms and accreditation payments cannot be published from Trámites", () => {
  assert.ok(tramitePublicationError({ ...publishable, archivedAt: new Date() }));
  assert.ok(tramitePublicationError({ ...publishable, kind: "pagos" }));
});

test("publication rejects field names that collide with submission metadata", () => {
  for (const name of ["slug", "idempotency_key", "website"]) {
    assert.ok(tramitePublicationError({
      ...publishable,
      formFields: [field, { ...field, id: name, name, label: "Otro campo" }],
    }));
  }
  assert.ok(tramitePublicationError({
    ...publishable,
    formFields: [field, { ...field, id: "list", name: "programa", type: "select" }],
  }));
});


test("history transitions preserve read-only deleted records and reserve purge for admin", async () => {
  const { tramiteHistoryActionError } = await import("./tramite-management");
  const live = { archivedAt: null, deletedAt: null };
  const archived = { archivedAt: new Date(), deletedAt: null };
  const deleted = { archivedAt: new Date(), deletedAt: new Date() };
  assert.equal(tramiteHistoryActionError(live, "delete", "admin"), null);
  assert.equal(tramiteHistoryActionError(archived, "delete", "area"), null);
  assert.ok(tramiteHistoryActionError(archived, "purge", "admin"));
  assert.ok(tramiteHistoryActionError(deleted, "delete", "admin"));
  assert.ok(tramiteHistoryActionError(deleted, "purge", "area"));
  assert.equal(tramiteHistoryActionError(deleted, "purge", "admin"), null);
});


test("documents need HTTPS links, while reservations need future dates and area notification", () => {
  const documents = { ...publishable, kind: "documentos", formFields: [], notificationEmail: null, typeConfig: { documents: [{title:"Documento", url:"https://example.org/documento.pdf"}] } };
  assert.equal(tramitePublicationError(documents), null);
  assert.ok(tramitePublicationError({...documents,typeConfig:{documents:[{title:"Documento",url:"javascript:alert(1)"}]}}));
  const booking = {...publishable, kind:"turnos", typeConfig:{slots:[{id:"90d8df7c-9ac3-4dca-a619-fc32f472d470",date:new Date(Date.now()+86400000).toISOString(),location:"Lugar",capacity:1}]}};
  assert.equal(tramitePublicationError(booking), null);
  assert.ok(tramitePublicationError({...booking,notificationEmail:null}));
  assert.ok(tramitePublicationError({...booking,typeConfig:{slots:[]}}));
});
