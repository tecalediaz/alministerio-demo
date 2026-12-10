import { cache } from "react";
import { getDb } from "@/db";
import type { AreaOption, AreaRecord } from "./catalog";
import { createAreaStore } from "./store";

export const loadAreaRecords = cache(async (): Promise<AreaRecord[]> => {
  return createAreaStore(getDb()).listAreas();
});

export async function loadAreaOptions(): Promise<AreaOption[]> {
  const areas = await loadAreaRecords();
  return areas.map(({ slug, name }) => ({ slug, name }));
}
