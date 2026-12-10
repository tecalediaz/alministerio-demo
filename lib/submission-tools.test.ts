import assert from "node:assert/strict";
import { test } from "node:test";
import { exportSubmissionsCsv, parseSubmissionFilters, nextEmailAttempt, buildSubmissionNoticeEmail, isSubmissionId } from "./submission-tools";

test("receipt routes reject malformed UUIDs before querying PostgreSQL", () => {
  assert.equal(isSubmissionId("f".repeat(36)), false);
  assert.equal(isSubmissionId("------------------------------------"), false);
  assert.equal(isSubmissionId("9d6d027e-a5b7-4e24-bec8-072d3e9f0374"), true);
});

test("CSV includes removed historical fields and prevents spreadsheet formula execution", () => {
  const csv = exportSubmissionsCsv([
    { id: "uno", tramiteTitle: "Inscripción", createdAt: new Date("2026-09-28T12:00:00Z"), fieldsSnapshot: [{ id: "a", name: "nombre", label: "Nombre", type: "text", required: true }], answers: { nombre: "=IMPORTXML(\"x\")" } },
    { id: "dos", tramiteTitle: "Inscripción", createdAt: new Date("2026-09-28T13:00:00Z"), fieldsSnapshot: [{ id: "b", name: "nota", label: "Nota", type: "textarea", required: false }], answers: { nota: "Primera\nSegunda" } },
  ]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"Nombre","Nota"'));
  assert.ok(csv.includes("'=IMPORTXML"));
  assert.ok(csv.includes('"Primera\nSegunda"'));
});

test("CSV preserves renamed field titles and each historical select label", () => {
  const base = { id: "one", tramiteTitle: "Formulario", createdAt: new Date("2026-09-28T12:00:00Z") };
  const csv = exportSubmissionsCsv([
    { ...base, fieldsSnapshot: [{ id: "same", name: "estado", label: "Estado nuevo", type: "select", required: true, options: [{ value: "one", label: "Nueva opción" }] }], answers: { estado: "one" } },
    { ...base, id: "two", fieldsSnapshot: [{ id: "same", name: "estado", label: "Estado histórico", type: "select", required: true, options: [{ value: "one", label: "Opción anterior" }] }], answers: { estado: "one" } },
  ]);
  assert.ok(csv.includes('"Estado nuevo","Estado histórico"'));
  assert.ok(csv.includes('"Nueva opción",""'));
  assert.ok(csv.includes('"","Opción anterior"'));
});

test("invalid UUIDs, impossible dates and reversed ranges fail closed", () => {
  assert.throws(() => parseSubmissionFilters({ tramite: "no-uuid" }));
  assert.throws(() => parseSubmissionFilters({ desde: "2026-02-30" }));
  assert.throws(() => parseSubmissionFilters({ desde: "2026-10-01", hasta: "2026-09-28" }));
  const filters = parseSubmissionFilters({ desde: "2026-09-28", hasta: "2026-09-28", pagina: "0" });
  assert.equal(filters.page, 1);
  assert.equal(filters.start?.toISOString(), "2026-09-28T03:00:00.000Z");
  assert.equal(filters.end?.toISOString(), "2026-09-29T03:00:00.000Z");
});

test("transient errors get only three delayed retries; configuration errors stop", () => {
  const now = new Date("2026-09-28T12:00:00Z");
  assert.equal(nextEmailAttempt(1, true, now)?.toISOString(), "2026-09-28T12:01:00.000Z");
  assert.equal(nextEmailAttempt(2, true, now)?.toISOString(), "2026-09-28T12:05:00.000Z");
  assert.equal(nextEmailAttempt(3, true, now)?.toISOString(), "2026-09-28T12:30:00.000Z");
  assert.equal(nextEmailAttempt(4, true, now), null);
  assert.equal(nextEmailAttempt(1, false, now), null);
});

test("submission notice links to the panel, escapes metadata and leaves out answers", () => {
  const email = buildSubmissionNoticeEmail({ id: "uno", areaSlug: "ninez", tramiteTitle: '<img src=x onerror="x">', createdAt: new Date("2026-09-28T12:00:00Z") }, { appUrl: "https://al.example.org", areaName: "Niñez" });
  assert.ok(email.html.includes("https://al.example.org/areas/ninez/solicitudes/uno"));
  assert.ok(email.text.includes("https://al.example.org/areas/ninez/solicitudes/uno"));
  assert.ok(email.html.includes("&lt;img"));
  assert.equal(email.html.includes("<img"), false);
  assert.ok(email.subject.startsWith("Nueva solicitud:"));
});

test("CSV displays multiple selection labels from historical options", () => {
  const csv = exportSubmissionsCsv([{id:"choices",tramiteTitle:"Actividad",createdAt:new Date("2026-10-06T12:00:00Z"),fieldsSnapshot:[{id:"m",name:"dias",label:"Días",type:"checkbox",required:true,options:[{value:"a",label:"Lunes"},{value:"b",label:"Martes"}]}],answers:{dias:'["a","b"]'}}]);
  assert.ok(csv.includes('"Lunes; Martes"'));
});
