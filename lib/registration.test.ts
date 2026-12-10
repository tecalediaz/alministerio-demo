import assert from "node:assert/strict";
import test from "node:test";
import { registrationFieldsError, tramiteConfigSchema } from "./tramite-types";
import { tramitePublicationError } from "./tramite-management";

const fields: import("./site-tramites").SiteTramiteFormField[] = [{ id: "dni", name: "dni", label: "DNI", type: "dni", required: true }];
test("registration requires an integer capacity and an ordered optional window", () => {
  assert.ok(tramiteConfigSchema.safeParse({ registration: { capacity: 20 } }).success);
  for (const capacity of [0, -1, 1.5, 100001]) assert.equal(tramiteConfigSchema.safeParse({ registration: { capacity } }).success, false);
  assert.equal(tramiteConfigSchema.safeParse({ registration: { capacity: 20, opensAt: "2026-10-07T00:00:00Z", closesAt: "2026-10-06T00:00:00Z" } }).success, false);
});
test("registration requires a mandatory DNI under its stable name", () => {
  assert.equal(registrationFieldsError(fields), null);
  for (const field of [{ ...fields[0], required: false }, { ...fields[0], type: "text" as const }, { ...fields[0], name: "documento" }]) assert.ok(registrationFieldsError([field]));
});
test("an inscription cannot be published without its configuration or identification field", () => {
  const item = { kind: "inscripcion", archivedAt: null, notificationEmail: "area@example.org", formFields: fields };
  assert.ok(tramitePublicationError(item));
  assert.equal(tramitePublicationError({ ...item, typeConfig: { registration: { capacity: 20 } } }), null);
  assert.ok(tramitePublicationError({ ...item, formFields: [], typeConfig: { registration: { capacity: 20 } } }));
});
