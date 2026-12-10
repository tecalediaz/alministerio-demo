import test from "node:test";
import assert from "node:assert/strict";
import {
  eventFormMeta,
  isRealHm,
  isRealYmd,
  resolveCalendarEventTimes,
  resolveEventAllDay,
} from "./event-input";

test("rechaza fechas que no existen y acepta las reales", () => {
  for (const bad of ["2026-02-31", "2026-02-29", "2026-13-01", "2026-00-10", "2026-04-31", "0999-01-01", "26-1-1", ""]) {
    assert.equal(isRealYmd(bad), false, bad);
  }
  for (const ok of ["2026-02-28", "2028-02-29", "2026-12-31", "2026-01-01"]) {
    assert.equal(isRealYmd(ok), true, ok);
  }
});

test("rechaza horas imposibles", () => {
  for (const bad of ["25:99", "24:00", "12:60", "9:00", "ab:cd", ""]) assert.equal(isRealHm(bad), false, bad);
  for (const ok of ["00:00", "09:30", "23:59"]) assert.equal(isRealHm(ok), true, ok);
});

test("una fecha imposible vuelve con error en el campo de fecha, no un error genérico", () => {
  const r = resolveCalendarEventTimes({ startDate: "2026-02-31", startTime: "10:00", allDay: false });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.field, "startDate");
    assert.match(r.error, /no existe/);
  }
});

test("horas imposibles marcan el campo que corresponde", () => {
  const start = resolveCalendarEventTimes({ startDate: "2026-03-10", startTime: "25:99", allDay: false });
  assert.deepEqual(start.ok ? null : start.field, "startTime");
  const end = resolveCalendarEventTimes({ startDate: "2026-03-10", startTime: "10:00", endTime: "10:75", allDay: false });
  assert.deepEqual(end.ok ? null : end.field, "endTime");
  const missing = resolveCalendarEventTimes({ startDate: "2026-03-10", startTime: null, allDay: false });
  assert.deepEqual(missing.ok ? null : missing.field, "startTime");
});

test("la hora de fin no puede ser anterior al inicio", () => {
  const r = resolveCalendarEventTimes({ startDate: "2026-03-10", startTime: "18:00", endTime: "09:00", allDay: false });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.field, "endTime");
  const same = resolveCalendarEventTimes({ startDate: "2026-03-10", startTime: "18:00", endTime: "18:00", allDay: false });
  assert.equal(same.ok, true);
});

test("interpreta la hora en la zona del calendario (Argentina, UTC-3)", () => {
  const r = resolveCalendarEventTimes({ startDate: "2026-03-10", startTime: "09:00", endTime: "10:30", allDay: false });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.startsAt.toISOString(), "2026-03-10T12:00:00.000Z");
    assert.equal(r.endsAt?.toISOString(), "2026-03-10T13:30:00.000Z");
  }
});

test("todo el día ignora las horas y ocupa el día en la zona del calendario", () => {
  const r = resolveCalendarEventTimes({ startDate: "2026-07-09", startTime: "99:99", endTime: "nada", allDay: true });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.startsAt.toISOString(), "2026-07-09T15:00:00.000Z");
    assert.equal(r.endsAt?.toISOString(), "2026-07-10T02:59:59.999Z");
  }
});

test("editar o duplicar conserva el tipo y el todo el día del evento", () => {
  assert.deepEqual(eventFormMeta({ kind: "EFEMERIDE", allDay: true }), { kind: "EFEMERIDE", allDay: true });
  assert.deepEqual(eventFormMeta({ kind: "CUMPLEANOS", allDay: true }), { kind: "CUMPLEANOS", allDay: true });
  assert.deepEqual(eventFormMeta({ kind: "GENERAL", allDay: false }), { kind: "GENERAL", allDay: false });
  assert.deepEqual(eventFormMeta(null), { kind: "ACTIVIDAD", allDay: false });
});

test("el servidor respeta el todo el día explícito y solo lo deduce del tipo si falta", () => {
  assert.equal(resolveEventAllDay("EFEMERIDE", false), false);
  assert.equal(resolveEventAllDay("ACTIVIDAD", true), true);
  assert.equal(resolveEventAllDay("EFEMERIDE", undefined), true);
  assert.equal(resolveEventAllDay("ACTIVIDAD", null), false);
});
