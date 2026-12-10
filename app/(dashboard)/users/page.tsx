import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { users, userAreaMemberships } from "@/db/schema";
import { APP_ROLE_OPTIONS } from "@/lib/auth/permissions-catalog";
import { canManageUsers } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { loadAreaOptions } from "@/lib/areas/runtime";
import { redirect } from "next/navigation";
import {
  UsersAdminView,
  type AppRoleOptionDTO,
  type UsersPageUserDTO,
} from "./users-admin-view";

export const dynamic = "force-dynamic";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  if (!session || !canManageUsers(session)) {
    redirect("/");
  }

  const { tab } = await searchParams;
  const initialTab = tab === "pendientes" ? "pendientes" : "usuarios";

  const db = getDb();
  const rolesForPicker: AppRoleOptionDTO[] = APP_ROLE_OPTIONS.map((r) => ({
    slug: r.slug,
    name: r.name,
  }));

  const [rows, memberships, areas] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        phone: users.phone,
        createdAt: users.createdAt,
        appRole: users.appRole,
        registrationStatus: users.registrationStatus,
      })
      .from(users)
      .orderBy(asc(users.email)),
    db.select({ userId: userAreaMemberships.userId, areaSlug: userAreaMemberships.areaSlug, canManageTramites: userAreaMemberships.canManageTramites, canManageContent: userAreaMemberships.canManageContent }).from(userAreaMemberships),
    loadAreaOptions(),
  ]);

  const userList: UsersPageUserDTO[] = rows.map((row) => ({
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    phone: row.phone,
    createdAt: row.createdAt.toISOString(),
    appRole: row.appRole,
    registrationStatus: row.registrationStatus,
    areaMemberships: memberships.filter((membership) => membership.userId === row.id).map(({ areaSlug, canManageTramites, canManageContent }) => ({ areaSlug, canManageTramites, canManageContent })),
  }));

  return (
    <UsersAdminView
      currentUserId={session.sub}
      roles={rolesForPicker}
      areas={areas}
      users={userList}
      initialTab={initialTab}
    />
  );
}
