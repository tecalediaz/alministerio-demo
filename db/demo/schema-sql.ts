/** Generado por scripts/demo-export-schema.ts. No editar a mano. */
export const DEMO_SCHEMA_SQL = `
CREATE TYPE "public"."al_calendar_event_kind" AS ENUM('EFEMERIDE', 'ACTIVIDAD', 'CUMPLEANOS', 'GENERAL');
CREATE TYPE "public"."al_calendar_event_source" AS ENUM('MANUAL', 'AI_ACCEPTED');
CREATE TYPE "public"."app_user_role" AS ENUM('admin', 'general', 'area', 'redes_sistemas');
CREATE TYPE "public"."site_tramite_kind" AS ENUM('form', 'pagos', 'turnos', 'documentos', 'actividad', 'inscripcion');
CREATE TYPE "public"."user_registration_status" AS ENUM('pending', 'approved');
CREATE TABLE "al_calendar_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"area_slug" text,
	"title" text NOT NULL,
	"description" text,
	"link" text,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone,
	"all_day" boolean DEFAULT false NOT NULL,
	"kind" "al_calendar_event_kind" DEFAULT 'ACTIVIDAD' NOT NULL,
	"source" "al_calendar_event_source" DEFAULT 'MANUAL' NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "app_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "message_case_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"actor_user_id" uuid,
	"event_type" text NOT NULL,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "message_case_screenshots" (
	"case_id" uuid PRIMARY KEY NOT NULL,
	"image_base64" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "message_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_number" integer DEFAULT nextval('message_case_number_seq') NOT NULL,
	"account_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"social_username" text NOT NULL,
	"area_slug" text NOT NULL,
	"original_message" text NOT NULL,
	"whatsapp_text" text,
	"conversation_url" text,
	"assigned_to_user_id" uuid,
	"status" text DEFAULT 'new' NOT NULL,
	"official_info" text,
	"reply_text" text,
	"created_by_user_id" uuid,
	"meta_conversation_id" uuid,
	"meta_send_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "message_cases_case_number_unique" UNIQUE("case_number")
);

CREATE TABLE "meta_conversation_deletions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid,
	"platform" text NOT NULL,
	"message_count" integer NOT NULL,
	"deleted_by_user_id" uuid,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "meta_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_id" text NOT NULL,
	"platform" text NOT NULL,
	"user_id" text NOT NULL,
	"user_name" text,
	"last_inbound_at" timestamp with time zone,
	"sending_since" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meta_conversations_page_id_platform_user_id_unique" UNIQUE("page_id","platform","user_id")
);

CREATE TABLE "meta_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"meta_message_id" text NOT NULL,
	"direction" text NOT NULL,
	"text" text,
	"attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	"sent_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meta_messages_meta_message_id_unique" UNIQUE("meta_message_id")
);

CREATE TABLE "meta_pages" (
	"page_id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"ig_user_id" text,
	"ig_username" text,
	"account_id" uuid,
	"page_token_encrypted" text NOT NULL,
	"connected_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meta_pages_ig_user_id_unique" UNIQUE("ig_user_id")
);

CREATE TABLE "password_reset_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "password_reset_tokens_token_hash_unique" UNIQUE("token_hash")
);

CREATE TABLE "site_area_content" (
	"area_slug" text PRIMARY KEY NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"hours" text DEFAULT '' NOT NULL,
	"latitude" double precision,
	"longitude" double precision,
	"faqs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "site_area_sedes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"area_id" uuid NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"address" text NOT NULL,
	"hours" text DEFAULT '' NOT NULL,
	"latitude" double precision,
	"longitude" double precision,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "site_areas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"need" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"cover_url" text,
	"cover_key" text,
	"account_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_areas_slug_unique" UNIQUE("slug")
);

CREATE TABLE "site_gestiones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"summary" text,
	"image_url" text NOT NULL,
	"image_key" text,
	"image_alt" text DEFAULT '' NOT NULL,
	"href" text,
	"area_slug" text,
	"published" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "site_submission_rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone DEFAULT now() NOT NULL,
	"count" integer DEFAULT 1 NOT NULL
);

CREATE TABLE "site_tramite_email_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" uuid NOT NULL,
	"recipient" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_at" timestamp with time zone,
	"last_error" text,
	"provider_message_id" text,
	"provider_log_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_tramite_email_jobs_submission_id_unique" UNIQUE("submission_id")
);

CREATE TABLE "site_tramite_pagos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tramite_id" uuid NOT NULL,
	"programa" text NOT NULL,
	"periodo" text NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	"note" text DEFAULT '' NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "site_tramite_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tramite_id" uuid NOT NULL,
	"idempotency_key" uuid NOT NULL,
	"request_fingerprint" text NOT NULL,
	"tramite_title" text NOT NULL,
	"area_slug" text NOT NULL,
	"fields_snapshot" jsonb NOT NULL,
	"answers" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_tramite_submissions_idempotency_key_unique" UNIQUE("idempotency_key")
);

CREATE TABLE "site_tramites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"area_slug" text NOT NULL,
	"need" text NOT NULL,
	"image_url" text,
	"image_alt" text DEFAULT '' NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"who" text DEFAULT '' NOT NULL,
	"how" text DEFAULT '' NOT NULL,
	"requirements" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"notification_email" text,
	"archived_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"form_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"type_config" jsonb DEFAULT '{"slots":[],"documents":[]}'::jsonb NOT NULL,
	"kind" "site_tramite_kind" DEFAULT 'form' NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_tramites_slug_unique" UNIQUE("slug")
);

CREATE TABLE "social_account_docs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"raw_input" text,
	"structured_doc" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_account_docs_slug_unique" UNIQUE("slug")
);

CREATE TABLE "user_area_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"area_slug" text NOT NULL,
	"can_manage_tramites" boolean DEFAULT false NOT NULL,
	"can_manage_content" boolean DEFAULT false NOT NULL
);

CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" text,
	"phone" text,
	"app_role" "app_user_role" DEFAULT 'general' NOT NULL,
	"registration_status" "user_registration_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accounts_tabla_column_prefs" jsonb,
	"access_version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_phone_unique" UNIQUE("phone")
);

ALTER TABLE "al_calendar_events" ADD CONSTRAINT "al_calendar_events_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "message_case_events" ADD CONSTRAINT "message_case_events_case_id_message_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."message_cases"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "message_case_events" ADD CONSTRAINT "message_case_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "message_case_screenshots" ADD CONSTRAINT "message_case_screenshots_case_id_message_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."message_cases"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "message_cases" ADD CONSTRAINT "message_cases_account_id_social_account_docs_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."social_account_docs"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "message_cases" ADD CONSTRAINT "message_cases_assigned_to_user_id_users_id_fk" FOREIGN KEY ("assigned_to_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "message_cases" ADD CONSTRAINT "message_cases_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "message_cases" ADD CONSTRAINT "message_cases_meta_conversation_id_meta_conversations_id_fk" FOREIGN KEY ("meta_conversation_id") REFERENCES "public"."meta_conversations"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "meta_conversation_deletions" ADD CONSTRAINT "meta_conversation_deletions_account_id_social_account_docs_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."social_account_docs"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "meta_conversation_deletions" ADD CONSTRAINT "meta_conversation_deletions_deleted_by_user_id_users_id_fk" FOREIGN KEY ("deleted_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "meta_conversations" ADD CONSTRAINT "meta_conversations_page_id_meta_pages_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."meta_pages"("page_id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "meta_messages" ADD CONSTRAINT "meta_messages_conversation_id_meta_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."meta_conversations"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "meta_messages" ADD CONSTRAINT "meta_messages_sent_by_user_id_users_id_fk" FOREIGN KEY ("sent_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "meta_pages" ADD CONSTRAINT "meta_pages_account_id_social_account_docs_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."social_account_docs"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "meta_pages" ADD CONSTRAINT "meta_pages_connected_by_user_id_users_id_fk" FOREIGN KEY ("connected_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "site_area_sedes" ADD CONSTRAINT "site_area_sedes_area_id_site_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."site_areas"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "site_areas" ADD CONSTRAINT "site_areas_account_id_social_account_docs_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."social_account_docs"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "site_tramite_email_jobs" ADD CONSTRAINT "site_tramite_email_jobs_submission_id_site_tramite_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."site_tramite_submissions"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "site_tramite_pagos" ADD CONSTRAINT "site_tramite_pagos_tramite_id_site_tramites_id_fk" FOREIGN KEY ("tramite_id") REFERENCES "public"."site_tramites"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "site_tramite_submissions" ADD CONSTRAINT "site_tramite_submissions_tramite_id_site_tramites_id_fk" FOREIGN KEY ("tramite_id") REFERENCES "public"."site_tramites"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "social_account_docs" ADD CONSTRAINT "social_account_docs_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "user_area_memberships" ADD CONSTRAINT "user_area_memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "idx_al_calendar_events_area_starts_at" ON "al_calendar_events" USING btree ("area_slug","starts_at");
CREATE INDEX "idx_al_calendar_events_area_ends_at" ON "al_calendar_events" USING btree ("area_slug","ends_at") WHERE "al_calendar_events"."ends_at" IS NOT NULL;
CREATE INDEX "idx_al_calendar_events_starts_at" ON "al_calendar_events" USING btree ("starts_at");
CREATE INDEX "idx_al_calendar_events_ends_at" ON "al_calendar_events" USING btree ("ends_at");
CREATE INDEX "message_case_events_case_created_idx" ON "message_case_events" USING btree ("case_id","created_at");
CREATE INDEX "message_cases_area_status_created_idx" ON "message_cases" USING btree ("area_slug","status","created_at");
CREATE INDEX "message_cases_assignee_status_idx" ON "message_cases" USING btree ("assigned_to_user_id","status");
CREATE INDEX "message_cases_meta_conversation_idx" ON "message_cases" USING btree ("meta_conversation_id","created_at");
CREATE INDEX "meta_messages_conversation_sent_idx" ON "meta_messages" USING btree ("conversation_id","sent_at");
CREATE INDEX "password_reset_tokens_user_idx" ON "password_reset_tokens" USING btree ("user_id");
CREATE INDEX "site_area_sedes_area_idx" ON "site_area_sedes" USING btree ("area_id","sort_order");
CREATE INDEX "site_gestiones_published_idx" ON "site_gestiones" USING btree ("sort_order","published_at") WHERE "site_gestiones"."published" = true;
CREATE INDEX "site_gestiones_area_published_idx" ON "site_gestiones" USING btree ("area_slug","sort_order","published_at") WHERE "site_gestiones"."published" = true AND "site_gestiones"."area_slug" IS NOT NULL;
CREATE INDEX "site_email_jobs_due_idx" ON "site_tramite_email_jobs" USING btree ("status","next_attempt_at");
CREATE INDEX "site_tramite_pagos_tramite_published_idx" ON "site_tramite_pagos" USING btree ("tramite_id","published","scheduled_at");
CREATE INDEX "site_submissions_area_date_idx" ON "site_tramite_submissions" USING btree ("area_slug","created_at","id");
CREATE INDEX "site_submissions_tramite_date_idx" ON "site_tramite_submissions" USING btree ("tramite_id","created_at");
CREATE INDEX "site_tramites_published_idx" ON "site_tramites" USING btree ("sort_order","published_at") WHERE "site_tramites"."published" = true;
CREATE INDEX "site_tramites_area_published_idx" ON "site_tramites" USING btree ("area_slug","sort_order","published_at") WHERE "site_tramites"."published" = true;
CREATE INDEX "idx_social_account_docs_name_search" ON "social_account_docs" USING btree ("name");
CREATE UNIQUE INDEX "user_area_memberships_user_area_idx" ON "user_area_memberships" USING btree ("user_id","area_slug");
`;
