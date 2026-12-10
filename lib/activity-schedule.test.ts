import assert from "node:assert/strict";
import test from "node:test";
import { tramiteConfigSchema } from "./tramite-types";
test("activity hours require days, valid times and ordered intervals", () => {
  const valid = { days: [1,3], start: "09:00", end: "11:00" };
  const parsed = tramiteConfigSchema.parse({ activitySchedule: [valid] });
  assert.deepEqual(parsed.activitySchedule, [valid]);
  for (const value of [{...valid,days:[]},{...valid,days:[7]},{...valid,start:"25:00"},{...valid,end:"08:00"}]) {
    assert.equal(tramiteConfigSchema.safeParse({activitySchedule:[value]}).success,false);
  }
});
