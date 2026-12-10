import { neon } from "@/db/postgres";
import type { SessionPayload } from "./session";
import type { UserAccessInput } from "./user-access-input";

/** Consulta parametrizada compartida por Neon HTTP y las pruebas con Postgres aislado. */
export function buildUserAccessQuery(session: SessionPayload, userId: string, input: Extract<UserAccessInput, { ok: true }>, approve: boolean) {
  return {
    text: `WITH changed AS (
      UPDATE users AS target
      SET app_role = $1::app_user_role, registration_status = 'approved',
          access_version = target.access_version + 1, updated_at = now()
      WHERE target.id = $2::uuid
        AND target.registration_status = $3::user_registration_status
        AND EXISTS (SELECT 1 FROM users AS actor WHERE actor.id = $4::uuid
          AND actor.app_role = 'admin' AND actor.registration_status = 'approved' AND actor.access_version = $5)
        AND (target.app_role <> 'admin' OR $1 = 'admin' OR
          (SELECT count(*) FROM users WHERE app_role = 'admin' AND registration_status = 'approved') > 1)
      RETURNING target.id
    ), removed AS (
      DELETE FROM user_area_memberships AS membership USING changed
      WHERE membership.user_id = changed.id RETURNING membership.id
    ), assigned AS (
      INSERT INTO user_area_memberships (user_id, area_slug, can_manage_tramites, can_manage_content)
      SELECT changed.id, assignment.area_slug, assignment.can_manage_tramites, assignment.can_manage_content
      FROM changed CROSS JOIN jsonb_to_recordset($6::jsonb) AS assignment(area_slug text, can_manage_tramites boolean, can_manage_content boolean)
      WHERE (SELECT count(*) FROM removed) >= 0 RETURNING id
    ) SELECT id FROM changed`,
    values: [input.appRole, userId, approve ? "pending" : "approved", session.sub, session.accessVersion,
      JSON.stringify(input.areaMemberships.map((membership) => ({ area_slug: membership.areaSlug, can_manage_tramites: input.appRole === "area" && membership.canManageContent === true, can_manage_content: input.appRole === "area" && membership.canManageContent === true })))],
  };
}

export function buildUserDeleteQuery(session: SessionPayload, userId: string) {
  return {
    text: `DELETE FROM users AS target WHERE target.id = $1::uuid AND target.id <> $2::uuid
      AND EXISTS (SELECT 1 FROM users AS actor WHERE actor.id = $2::uuid
        AND actor.app_role = 'admin' AND actor.registration_status = 'approved' AND actor.access_version = $3)
      AND (target.app_role <> 'admin' OR target.registration_status <> 'approved' OR
        (SELECT count(*) FROM users WHERE app_role = 'admin' AND registration_status = 'approved') > 1)
      RETURNING target.id`,
    values: [userId, session.sub, session.accessVersion],
  };
}

function accessSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}

/** El lock serializa bajas y cambios de administradores dentro de una sola transacción. */
export async function persistUserAccess(session: SessionPayload, userId: string, input: Extract<UserAccessInput, { ok: true }>, approve: boolean): Promise<boolean> {
  const sql = accessSql();
  const query = buildUserAccessQuery(session, userId, input, approve);
  const result = await sql.transaction([
    sql`LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE`,
    sql.query(query.text, query.values),
  ]);
  return result[1].length === 1;
}

export async function deleteUserWithAdminProtection(session: SessionPayload, userId: string): Promise<boolean> {
  const sql = accessSql();
  const query = buildUserDeleteQuery(session, userId);
  const result = await sql.transaction([
    sql`LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE`,
    sql.query(query.text, query.values),
  ]);
  return result[1].length === 1;
}
