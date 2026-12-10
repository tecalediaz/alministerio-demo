import assert from "node:assert/strict";
import test from "node:test";
import { formatSedeHours, parseSedeHours, sedeHoursError, validateStoredSedeHours } from "./sede-hours";

test("weekday hours round-trip and reject overlaps", () => {
  const blocks = [
    { days: [1, 2, 3, 4, 5], start: "08:00", end: "16:00" },
    { days: [6], start: "09:00", end: "12:00" },
  ];
  const stored = formatSedeHours(blocks);
  assert.equal(stored, "Lunes a viernes · 08:00–16:00\nSábado · 09:00–12:00");
  assert.deepEqual(parseSedeHours(stored).blocks, blocks);
  assert.equal(sedeHoursError(blocks), null);
  const overlap = [{ days: [1], start: "08:00", end: "13:00" }, { days: [1], start: "12:00", end: "16:00" }];
  assert.match(sedeHoursError(overlap) ?? "", /lunes/);
  assert.match(validateStoredSedeHours(formatSedeHours(overlap)) ?? "", /lunes/);
  assert.equal(parseSedeHours("De 8 a 13").legacy, "De 8 a 13");
  assert.equal(validateStoredSedeHours("De 8 a 13"), null);
  const split = { days: [1, 2, 3, 4, 5], start: "08:00", end: "13:00", secondStart: "17:00", secondEnd: "20:00" };
  const splitText = formatSedeHours([split]);
  assert.equal(splitText, "Lunes a viernes · 08:00–13:00 y 17:00–20:00");
  assert.deepEqual(parseSedeHours(splitText).blocks, [split]);
  assert.deepEqual(parseSedeHours("Lunes a viernes · 08:00–13:00\nLunes a viernes · 17:00–20:00").blocks, [split]);
  assert.match(sedeHoursError([{ ...split, secondStart: "12:00", secondEnd: "18:00" }]) ?? "", /lunes/);
});
