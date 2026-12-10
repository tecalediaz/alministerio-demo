import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  alCalendarEvents,
  siteAreaContent,
  siteAreas,
  siteAreaSedes,
  siteGestiones,
  siteTramites,
  siteTramiteSubmissions,
  socialAccountDocs,
  userAreaMemberships,
} from "@/db/schema";
import type { AreaDeleteCounts, AreaRecord, ParsedArea, SedeRecord } from "./catalog";

export type AreaStore = {
  listAreas(): Promise<AreaRecord[]>;
  getArea(id: string): Promise<{ area: AreaRecord; sedes: SedeRecord[] } | null>;
  listAccountOptions(): Promise<{ id: string; name: string }[]>;
  countsForSlug(slug: string): Promise<AreaDeleteCounts>;
  save(areaId: string | null, value: ParsedArea, cover: { url: string | null; key: string | null } | undefined): Promise<{ id: string }>;
  deleteArea(id: string): Promise<void>;
};

export function areaWritePlan(existingSedeIds: string[], incoming: { id: string | null }[]): { deleteIds: string[]; upserts: number } {
  const keep = new Set(incoming.flatMap((sede) => (sede.id ? [sede.id] : [])));
  return {
    deleteIds: existingSedeIds.filter((id) => !keep.has(id)),
    upserts: incoming.length,
  };
}

function toAreaRecord(row: typeof siteAreas.$inferSelect): AreaRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    kind: row.kind as AreaRecord["kind"],
    need: row.need as AreaRecord["need"],
    summary: row.summary,
    coverUrl: row.coverUrl,
    coverKey: row.coverKey,
    accountId: row.accountId,
  };
}

function toSedeRecord(row: typeof siteAreaSedes.$inferSelect): SedeRecord {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    hours: row.hours,
    latitude: row.latitude,
    longitude: row.longitude,
    sortOrder: row.sortOrder,
  };
}

export function createAreaStore(db: ReturnType<typeof getDb>): AreaStore {
  return {
    async listAreas() {
      const rows = await db.select().from(siteAreas).orderBy(asc(siteAreas.name));
      return rows.map(toAreaRecord);
    },

    async getArea(id) {
      const [area] = await db.select().from(siteAreas).where(eq(siteAreas.id, id)).limit(1);
      if (!area) return null;
      const sedes = await db
        .select()
        .from(siteAreaSedes)
        .where(eq(siteAreaSedes.areaId, id))
        .orderBy(asc(siteAreaSedes.sortOrder), asc(siteAreaSedes.id));
      return { area: toAreaRecord(area), sedes: sedes.map(toSedeRecord) };
    },

    async listAccountOptions() {
      return db
        .select({ id: socialAccountDocs.id, name: socialAccountDocs.name })
        .from(socialAccountDocs)
        .orderBy(asc(socialAccountDocs.name));
    },

    async countsForSlug(slug) {
      const count = sql<number>`count(*)::int`;
      // Los trámites eliminados también cuentan: siguen apuntando al área.
      const [[tramites], [destacados], [solicitudes], [eventos]] = await Promise.all([
        db.select({ count }).from(siteTramites).where(eq(siteTramites.areaSlug, slug)),
        db.select({ count }).from(siteGestiones).where(eq(siteGestiones.areaSlug, slug)),
        db.select({ count }).from(siteTramiteSubmissions).where(eq(siteTramiteSubmissions.areaSlug, slug)),
        db.select({ count }).from(alCalendarEvents).where(eq(alCalendarEvents.areaSlug, slug)),
      ]);
      return {
        tramites: tramites?.count ?? 0,
        destacados: destacados?.count ?? 0,
        solicitudes: solicitudes?.count ?? 0,
        eventos: eventos?.count ?? 0,
      };
    },

    async save(areaId, value, cover) {
      return db.transaction(async (tx) => {
        const coverFields = cover === undefined ? {} : { coverUrl: cover.url, coverKey: cover.key };
        const fields = {
          name: value.name,
          kind: value.kind,
          need: value.need,
          summary: value.summary,
          accountId: value.accountId,
          updatedAt: new Date(),
          ...coverFields,
        };

        let id = areaId;
        if (!id) {
          const [created] = await tx
            .insert(siteAreas)
            .values({ slug: value.slug, ...fields })
            .returning({ id: siteAreas.id });
          id = created.id;
        } else {
          await tx.update(siteAreas).set(fields).where(eq(siteAreas.id, id));
        }

        const existing = await tx.select({ id: siteAreaSedes.id }).from(siteAreaSedes).where(eq(siteAreaSedes.areaId, id));
        const plan = areaWritePlan(
          existing.map((row) => row.id),
          value.sedes,
        );
        if (plan.deleteIds.length > 0) {
          await tx
            .delete(siteAreaSedes)
            .where(and(eq(siteAreaSedes.areaId, id), inArray(siteAreaSedes.id, plan.deleteIds)));
        }

        for (const [index, sede] of value.sedes.entries()) {
          const sedeFields = {
            areaId: id,
            name: sede.name,
            address: sede.address,
            hours: sede.hours,
            latitude: sede.latitude,
            longitude: sede.longitude,
            sortOrder: index,
            updatedAt: new Date(),
          };
          if (sede.id) {
            await tx
              .update(siteAreaSedes)
              .set(sedeFields)
              .where(and(eq(siteAreaSedes.id, sede.id), eq(siteAreaSedes.areaId, id)));
          } else {
            await tx.insert(siteAreaSedes).values(sedeFields);
          }
        }

        return { id };
      });
    },

    async deleteArea(id) {
      await db.transaction(async (tx) => {
        const [area] = await tx.select({ slug: siteAreas.slug }).from(siteAreas).where(eq(siteAreas.id, id)).limit(1);
        if (!area) return;
        await tx.delete(siteAreas).where(eq(siteAreas.id, id));
        await tx.delete(siteAreaContent).where(eq(siteAreaContent.areaSlug, area.slug));
        await tx.delete(userAreaMemberships).where(eq(userAreaMemberships.areaSlug, area.slug));
        // Los eventos del área no se pasan a la agenda general: si los hay, la eliminación se bloquea antes.
      });
    },
  };
}
