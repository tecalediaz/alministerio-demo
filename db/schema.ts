import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql, relations } from "drizzle-orm";
import type { SiteTramiteFormField } from "@/lib/site-tramites";

export const alCalendarEventSourceEnum = pgEnum("al_calendar_event_source", [
  "MANUAL",
  "AI_ACCEPTED",
]);

export const alCalendarEventKindEnum = pgEnum("al_calendar_event_kind", [
  "EFEMERIDE",
  "ACTIVIDAD",
  "CUMPLEANOS",
  "GENERAL",
]);

/** Rol de aplicación (permisos efectivos: SEED_ROLE_PERMISSIONS en código). */
export const appUserRoleEnum = pgEnum("app_user_role", [
  "admin",
  "general",
  "area",
  "redes_sistemas",
]);

/** Alta: el admin acepta la solicitud antes de que la cuenta pueda entrar. */
export const userRegistrationStatusEnum = pgEnum("user_registration_status", [
  "pending",
  "approved",
]);

/** Ficha de inscripción vs tabla de acreditaciones de pago. */
export const siteTramiteKindEnum = pgEnum("site_tramite_kind", [
  "form",
  "pagos",
  "turnos",
  "documentos",
  "actividad",
  "inscripcion",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name"),
  phone: text("phone").unique(),
  appRole: appUserRoleEnum("app_role").notNull().default("general"),
  registrationStatus: userRegistrationStatusEnum("registration_status")
    .notNull()
    .default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  /** Preferencias de columnas (vista tabular /accounts/tabla), por usuario. */
  accountsTablaColumnPrefs: jsonb("accounts_tabla_column_prefs"),
  accessVersion: integer("access_version").notNull().default(1),
});

/** Enlaces de recuperación de contraseña (migración 0085). Se guarda solo el hash del token; un uso, vence en 1 h. */
export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_reset_tokens_user_idx").on(t.userId)],
);

/** Documentación operativa de cuentas de redes (Cuentas). */
export const socialAccountDocs = pgTable(
  "social_account_docs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    rawInput: text("raw_input"),
    structuredDoc: jsonb("structured_doc")
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("idx_social_account_docs_name_search").on(t.name)],
);

/** Configuración global key-value del sistema. */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/** Eventos del calendario institucional (AlCalendario). */
export const alCalendarEvents = pgTable(
  "al_calendar_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    areaSlug: text("area_slug"),
    title: text("title").notNull(),
    description: text("description"),
    link: text("link"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    allDay: boolean("all_day").notNull().default(false),
    kind: alCalendarEventKindEnum("kind").notNull().default("ACTIVIDAD"),
    source: alCalendarEventSourceEnum("source").notNull().default("MANUAL"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("idx_al_calendar_events_area_starts_at").on(t.areaSlug, t.startsAt),
    index("idx_al_calendar_events_area_ends_at").on(t.areaSlug, t.endsAt).where(sql`${t.endsAt} IS NOT NULL`),
    index("idx_al_calendar_events_starts_at").on(t.startsAt),
    index("idx_al_calendar_events_ends_at").on(t.endsAt),
  ],
);

/** Publicaciones de gestión del sitio oficial (el sitio público). */
export const siteGestiones = pgTable(
  "site_gestiones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    summary: text("summary"),
    imageUrl: text("image_url").notNull(),
    imageKey: text("image_key"),
    imageAlt: text("image_alt").notNull().default(""),
    href: text("href"),
    areaSlug: text("area_slug"),
    published: boolean("published").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("site_gestiones_published_idx")
      .on(t.sortOrder, t.publishedAt)
      .where(sql`${t.published} = true`),
    index("site_gestiones_area_published_idx")
      .on(t.areaSlug, t.sortOrder, t.publishedAt)
      .where(sql`${t.published} = true AND ${t.areaSlug} IS NOT NULL`),
  ],
);

/** Trámites publicados en el sitio oficial (el sitio público). */
export const siteTramites = pgTable(
  "site_tramites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    areaSlug: text("area_slug").notNull(),
    need: text("need").notNull(),
    imageUrl: text("image_url"),
    imageAlt: text("image_alt").notNull().default(""),
    summary: text("summary").notNull().default(""),
    who: text("who").notNull().default(""),
    how: text("how").notNull().default(""),
    requirements: text("requirements").notNull().default(""),
    notes: text("notes").notNull().default(""),
    notificationEmail: text("notification_email"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    formFields: jsonb("form_fields")
      .$type<
        {
          id: string;
          name: string;
          type: "text" | "email" | "tel" | "dni" | "select" | "textarea" | "number" | "radio" | "checkbox";
          label: string;
          required: boolean;
          maxLength?: number;
          placeholder?: string;
          options?: { value: string; label: string }[];
        }[]
      >()
      .notNull()
      .default(sql`'[]'::jsonb`),
    typeConfig: jsonb("type_config").$type<import("@/lib/tramite-types").TramiteConfig>().notNull().default(sql`'{"slots":[],"documents":[]}'::jsonb`),
    kind: siteTramiteKindEnum("kind").notNull().default("form"),
    published: boolean("published").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("site_tramites_published_idx")
      .on(t.sortOrder, t.publishedAt)
      .where(sql`${t.published} = true`),
    index("site_tramites_area_published_idx")
      .on(t.areaSlug, t.sortOrder, t.publishedAt)
      .where(sql`${t.published} = true`),
  ],
);

/** Pagos / acreditaciones publicados en la ficha de tipo `pagos`. */
export const siteTramitePagos = pgTable(
  "site_tramite_pagos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tramiteId: uuid("tramite_id")
      .notNull()
      .references(() => siteTramites.id, { onDelete: "cascade" }),
    programa: text("programa").notNull(),
    periodo: text("periodo").notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    note: text("note").notNull().default(""),
    published: boolean("published").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("site_tramite_pagos_tramite_published_idx").on(
      t.tramiteId,
      t.published,
      t.scheduledAt,
    ),
  ],
);

/** Acceso por persona y área; la capacitación habilita la gestión. */
export const userAreaMemberships = pgTable("user_area_memberships", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  areaSlug: text("area_slug").notNull(),
  canManageTramites: boolean("can_manage_tramites").notNull().default(false),
  canManageContent: boolean("can_manage_content").notNull().default(false),
}, (t) => [uniqueIndex("user_area_memberships_user_area_idx").on(t.userId, t.areaSlug)]);

/** Copia histórica del formulario y sus respuestas. */
export const siteTramiteSubmissions = pgTable("site_tramite_submissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tramiteId: uuid("tramite_id").notNull().references(() => siteTramites.id, { onDelete: "restrict" }),
  idempotencyKey: uuid("idempotency_key").notNull().unique(),
  requestFingerprint: text("request_fingerprint").notNull(),
  tramiteTitle: text("tramite_title").notNull(),
  areaSlug: text("area_slug").notNull(),
  fieldsSnapshot: jsonb("fields_snapshot").$type<SiteTramiteFormField[]>().notNull(),
  answers: jsonb("answers").$type<Record<string, string>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("site_submissions_area_date_idx").on(t.areaSlug, t.createdAt, t.id),
  index("site_submissions_tramite_date_idx").on(t.tramiteId, t.createdAt),
]);

export const siteTramiteEmailJobs = pgTable("site_tramite_email_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  submissionId: uuid("submission_id").notNull().unique().references(() => siteTramiteSubmissions.id, { onDelete: "restrict" }),
  recipient: text("recipient").notNull(),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  lockedAt: timestamp("locked_at", { withTimezone: true }),
  lastError: text("last_error"),
  providerMessageId: text("provider_message_id"),
  providerLogId: text("provider_log_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("site_email_jobs_due_idx").on(t.status, t.nextAttemptAt)]);

export const siteSubmissionRateLimits = pgTable("site_submission_rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
  count: integer("count").notNull().default(1),
});

/** Páginas de Facebook conectadas por la API de Meta. El token de Página se guarda cifrado. */
export const metaPages = pgTable("meta_pages", {
  pageId: text("page_id").primaryKey(),
  name: text("name").notNull(),
  igUserId: text("ig_user_id").unique(),
  igUsername: text("ig_username"),
  accountId: uuid("account_id").references(() => socialAccountDocs.id, { onDelete: "set null" }),
  pageTokenEncrypted: text("page_token_encrypted").notNull(),
  connectedByUserId: uuid("connected_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Una conversación privada por Página, red y persona. */
export const metaConversations = pgTable("meta_conversations", {
  id: uuid("id").defaultRandom().primaryKey(),
  pageId: text("page_id").notNull().references(() => metaPages.pageId, { onDelete: "cascade" }),
  platform: text("platform").$type<"INSTAGRAM" | "FACEBOOK">().notNull(),
  userId: text("user_id").notNull(),
  userName: text("user_name"),
  lastInboundAt: timestamp("last_inbound_at", { withTimezone: true }),
  sendingSince: timestamp("sending_since", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique().on(t.pageId, t.platform, t.userId)]);

/** Mensajes de Meta; el id de Meta es único para no guardar dos veces un aviso repetido. */
export const metaMessages = pgTable("meta_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  conversationId: uuid("conversation_id").notNull().references(() => metaConversations.id, { onDelete: "cascade" }),
  metaMessageId: text("meta_message_id").notNull().unique(),
  direction: text("direction").$type<"in" | "out">().notNull(),
  text: text("text"),
  attachments: jsonb("attachments").$type<{ type: string; url: string | null }[]>().notNull().default(sql`'[]'::jsonb`),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull(),
  sentByUserId: uuid("sent_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("meta_messages_conversation_sent_idx").on(t.conversationId, t.sentAt)]);

/** Registro de conversaciones borradas: quién, cuándo y cuántos mensajes, sin su contenido. */
export const metaConversationDeletions = pgTable("meta_conversation_deletions", {
  id: uuid("id").defaultRandom().primaryKey(),
  accountId: uuid("account_id").references(() => socialAccountDocs.id, { onDelete: "set null" }),
  platform: text("platform").notNull(),
  messageCount: integer("message_count").notNull(),
  deletedByUserId: uuid("deleted_by_user_id").references(() => users.id, { onDelete: "set null" }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Consultas de redes derivadas por Comunicación a funcionarios de cada área. */
export const messageCases = pgTable("message_cases", {
  id: uuid("id").defaultRandom().primaryKey(),
  caseNumber: integer("case_number").notNull().default(sql`nextval('message_case_number_seq')`).unique(),
  accountId: uuid("account_id").notNull().references(() => socialAccountDocs.id, { onDelete: "restrict" }),
  platform: text("platform").notNull(),
  socialUsername: text("social_username").notNull(),
  /** Cada cuenta de redes funciona como área de Mensajes. */
  areaSlug: text("area_slug").notNull(),
  originalMessage: text("original_message").notNull(),
  whatsappText: text("whatsapp_text"),
  conversationUrl: text("conversation_url"),
  assignedToUserId: uuid("assigned_to_user_id").references(() => users.id, { onDelete: "set null" }),
  status: text("status").notNull().default("new"),
  officialInfo: text("official_info"),
  replyText: text("reply_text"),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  /** Conversación de Meta de la que llegó la consulta; `null` en las cargadas a mano. */
  metaConversationId: uuid("meta_conversation_id").references(() => metaConversations.id, { onDelete: "cascade" }),
  metaSendError: text("meta_send_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("message_cases_area_status_created_idx").on(t.areaSlug, t.status, t.createdAt),
  index("message_cases_assignee_status_idx").on(t.assignedToUserId, t.status),
  index("message_cases_meta_conversation_idx").on(t.metaConversationId, t.createdAt),
]);

/** Captura privada, consultada solo desde una ruta autenticada. */
export const messageCaseScreenshots = pgTable("message_case_screenshots", {
  caseId: uuid("case_id").primaryKey().references(() => messageCases.id, { onDelete: "cascade" }),
  imageBase64: text("image_base64").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Historial breve de cada consulta. */
export const messageCaseEvents = pgTable("message_case_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  caseId: uuid("case_id").notNull().references(() => messageCases.id, { onDelete: "cascade" }),
  actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
  eventType: text("event_type").notNull(),
  detail: text("detail"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("message_case_events_case_created_idx").on(t.caseId, t.createdAt)]);

// ── Relations ──

export const usersRelations = relations(users, ({ many }) => ({
  alCalendarEventsCreated: many(alCalendarEvents),
}));

export const socialAccountDocsRelations = relations(
  socialAccountDocs,
  ({ one }) => ({
    createdBy: one(users, {
      fields: [socialAccountDocs.createdByUserId],
      references: [users.id],
    }),
  }),
);

export const alCalendarEventsRelations = relations(alCalendarEvents, ({ one }) => ({
  createdBy: one(users, {
    fields: [alCalendarEvents.createdByUserId],
    references: [users.id],
  }),
}));

export const siteTramitesRelations = relations(siteTramites, ({ many }) => ({
  pagos: many(siteTramitePagos),
}));

export const siteTramitePagosRelations = relations(
  siteTramitePagos,
  ({ one }) => ({
    tramite: one(siteTramites, {
      fields: [siteTramitePagos.tramiteId],
      references: [siteTramites.id],
    }),
  }),
);

// ── Type exports ──

export type MessageCaseRow = typeof messageCases.$inferSelect;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type AppSettingRow = typeof appSettings.$inferSelect;
export type SocialAccountDocRow = typeof socialAccountDocs.$inferSelect;
export type AlCalendarEventRow = typeof alCalendarEvents.$inferSelect;
export type SiteGestionRow = typeof siteGestiones.$inferSelect;
export type SiteTramiteRow = typeof siteTramites.$inferSelect;
export type SiteTramitePagoRow = typeof siteTramitePagos.$inferSelect;

export const siteAreaContent = pgTable("site_area_content", {
  areaSlug: text("area_slug").primaryKey(),
  address: text("address").notNull().default(""), city: text("city").notNull().default(""), hours: text("hours").notNull().default(""),
  latitude: doublePrecision("latitude"), longitude: doublePrecision("longitude"),
  faqs: jsonb("faqs").$type<{id:string;question:string;answer:string;published:boolean}[]>().notNull().default([]),
  revision: integer("revision").notNull().default(1),
  createdAt: timestamp("created_at", {withTimezone:true}).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", {withTimezone:true}).notNull().defaultNow(),
});

/** Catálogo de áreas institucionales y sus sedes. */
export const siteAreas = pgTable("site_areas", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  need: text("need").notNull(),
  summary: text("summary").notNull().default(""),
  coverUrl: text("cover_url"),
  coverKey: text("cover_key"),
  accountId: uuid("account_id").references(() => socialAccountDocs.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const siteAreaSedes = pgTable(
  "site_area_sedes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    areaId: uuid("area_id")
      .notNull()
      .references(() => siteAreas.id, { onDelete: "cascade" }),
    name: text("name").notNull().default(""),
    address: text("address").notNull(),
    hours: text("hours").notNull().default(""),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("site_area_sedes_area_idx").on(t.areaId, t.sortOrder)],
);
