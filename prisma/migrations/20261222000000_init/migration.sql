-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('admin', 'treasurer', 'editor', 'project_lead', 'reviewer', 'board_member');

-- CreateEnum
CREATE TYPE "village" AS ENUM ('colihaut', 'dublanc', 'bioche');

-- CreateEnum
CREATE TYPE "project_status" AS ENUM ('idea', 'planning', 'seeking_funds', 'in_progress', 'completed', 'on_hold', 'advocating');

-- CreateEnum
CREATE TYPE "bucket" AS ENUM ('campaign', 'fund', 'restricted');

-- CreateEnum
CREATE TYPE "tx_direction" AS ENUM ('in', 'out');

-- CreateEnum
CREATE TYPE "tx_status" AS ENUM ('pending', 'approved');

-- CreateEnum
CREATE TYPE "tx_method" AS ENUM ('cash', 'bank_transfer', 'online', 'cheque', 'in_kind');

-- CreateEnum
CREATE TYPE "tx_category" AS ENUM ('materials', 'labour', 'transport', 'equipment', 'events', 'admin', 'fees', 'other');

-- CreateEnum
CREATE TYPE "payee_kind" AS ENUM ('business', 'individual', 'workers', 'organisation');

-- CreateEnum
CREATE TYPE "donor_location" AS ENUM ('local', 'diaspora');

-- CreateEnum
CREATE TYPE "advocacy_type" AS ENUM ('letter', 'meeting', 'petition', 'follow_up');

-- CreateEnum
CREATE TYPE "consent_purpose" AS ENUM ('name', 'photo', 'business_listing');

-- CreateEnum
CREATE TYPE "update_status" AS ENUM ('draft', 'published');

-- CreateEnum
CREATE TYPE "event_type" AS ENUM ('sport', 'youth', 'elders', 'church', 'market', 'training', 'clean_up', 'day_of_service', 'meeting', 'cultural', 'other');

-- CreateEnum
CREATE TYPE "document_kind" AS ENUM ('receipt', 'bank_statement', 'letter', 'photo', 'report', 'constitution', 'other');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "roles" "user_role"[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "emergency_mode" BOOLEAN NOT NULL DEFAULT false,
    "emergency_message" TEXT,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "villages" "village"[],
    "place" TEXT,
    "plan_slug" TEXT,
    "status" "project_status" NOT NULL DEFAULT 'idea',
    "hold_reason" TEXT,
    "summary" TEXT NOT NULL,
    "problem" TEXT,
    "beneficiaries" TEXT,
    "budget_cents" INTEGER,
    "bucket" "bucket" NOT NULL DEFAULT 'campaign',
    "start_on" DATE,
    "expected_finish_on" DATE,
    "finished_on" DATE,
    "lead_id" UUID,
    "is_sample" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "milestones" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "weight" INTEGER,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "done_on" DATE,
    "note" TEXT,
    "proof_photo_id" UUID,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "advocacy_actions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL,
    "taken_on" DATE NOT NULL,
    "type" "advocacy_type" NOT NULL,
    "sent_to" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "response" TEXT,
    "response_on" DATE,
    "attachment_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "advocacy_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "location" "donor_location" NOT NULL,
    "country" CHAR(2) NOT NULL DEFAULT 'DM',
    "village" "village",
    "contact" TEXT,
    "notes" TEXT,
    "is_sample" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "number" SERIAL NOT NULL,
    "direction" "tx_direction" NOT NULL,
    "bucket" "bucket" NOT NULL,
    "status" "tx_status" NOT NULL DEFAULT 'pending',
    "occurred_on" DATE NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "fees_cents" INTEGER NOT NULL DEFAULT 0,
    "original_currency" CHAR(3) NOT NULL DEFAULT 'XCD',
    "original_amount_minor" INTEGER NOT NULL,
    "fx_rate" DECIMAL(12,6) NOT NULL DEFAULT 1,
    "method" "tx_method" NOT NULL,
    "is_estimate" BOOLEAN NOT NULL DEFAULT false,
    "category" "tx_category",
    "description" TEXT NOT NULL,
    "project_id" UUID,
    "donor_id" UUID,
    "payee_name" TEXT,
    "payee_kind" "payee_kind",
    "workers_count" INTEGER,
    "work_days" DECIMAL(5,1),
    "correction_of" UUID,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ,
    "is_sample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reconciliations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "bucket" "bucket" NOT NULL,
    "month" DATE NOT NULL,
    "bank_balance_cents" INTEGER NOT NULL,
    "book_balance_cents" INTEGER NOT NULL,
    "difference_cents" INTEGER NOT NULL,
    "explanation" TEXT,
    "prepared_by" UUID NOT NULL,
    "checked_by" UUID NOT NULL,
    "checked_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statement_id" UUID,
    "is_sample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "reconciliations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "purpose" "consent_purpose" NOT NULL,
    "subject_name" TEXT NOT NULL,
    "subject_is_minor" BOOLEAN NOT NULL DEFAULT false,
    "given_by" TEXT NOT NULL,
    "donor_id" UUID,
    "given_on" DATE NOT NULL,
    "withdrawn_on" DATE,
    "evidence_id" UUID,
    "notes" TEXT,
    "recorded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "updates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "update_status" NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMPTZ,
    "project_id" UUID,
    "villages" "village"[],
    "author_id" UUID NOT NULL,
    "is_sample" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "updates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "event_type" NOT NULL,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ,
    "place" TEXT NOT NULL,
    "village" "village",
    "audience" TEXT,
    "organiser" TEXT NOT NULL,
    "contact_name" TEXT,
    "contact_phone" TEXT,
    "is_free" BOOLEAN NOT NULL DEFAULT true,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "approved_by" UUID,
    "submitted_by_name" TEXT,
    "recap" TEXT,
    "is_sample" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "kind" "document_kind" NOT NULL,
    "title" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "redacted_from" UUID,
    "transaction_id" UUID,
    "project_id" UUID,
    "taken_on" DATE,
    "uploaded_by" UUID NOT NULL,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" BIGSERIAL NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "table_name" TEXT NOT NULL,
    "row_id" TEXT,
    "action" TEXT NOT NULL,
    "actor_id" UUID,
    "db_role" TEXT NOT NULL,
    "old_data" JSONB,
    "new_data" JSONB,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "projects_slug_key" ON "projects"("slug");

-- CreateIndex
CREATE INDEX "projects_status_idx" ON "projects"("status");

-- CreateIndex
CREATE UNIQUE INDEX "milestones_project_id_position_key" ON "milestones"("project_id", "position");

-- CreateIndex
CREATE INDEX "advocacy_actions_project_id_taken_on_idx" ON "advocacy_actions"("project_id", "taken_on");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_number_key" ON "transactions"("number");

-- CreateIndex
CREATE INDEX "transactions_bucket_status_occurred_on_idx" ON "transactions"("bucket", "status", "occurred_on");

-- CreateIndex
CREATE INDEX "transactions_project_id_idx" ON "transactions"("project_id");

-- CreateIndex
CREATE UNIQUE INDEX "reconciliations_bucket_month_key" ON "reconciliations"("bucket", "month");

-- CreateIndex
CREATE INDEX "consents_donor_id_purpose_idx" ON "consents"("donor_id", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "updates_slug_key" ON "updates"("slug");

-- CreateIndex
CREATE INDEX "updates_status_published_at_idx" ON "updates"("status", "published_at");

-- CreateIndex
CREATE UNIQUE INDEX "events_slug_key" ON "events"("slug");

-- CreateIndex
CREATE INDEX "events_approved_starts_at_idx" ON "events"("approved", "starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "documents_storage_path_key" ON "documents"("storage_path");

-- CreateIndex
CREATE INDEX "documents_transaction_id_idx" ON "documents"("transaction_id");

-- CreateIndex
CREATE INDEX "audit_log_table_name_row_id_idx" ON "audit_log"("table_name", "row_id");

-- CreateIndex
CREATE INDEX "audit_log_at_idx" ON "audit_log"("at");

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_proof_photo_id_fkey" FOREIGN KEY ("proof_photo_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advocacy_actions" ADD CONSTRAINT "advocacy_actions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advocacy_actions" ADD CONSTRAINT "advocacy_actions_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_donor_id_fkey" FOREIGN KEY ("donor_id") REFERENCES "donors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_correction_of_fkey" FOREIGN KEY ("correction_of") REFERENCES "transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reconciliations" ADD CONSTRAINT "reconciliations_prepared_by_fkey" FOREIGN KEY ("prepared_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reconciliations" ADD CONSTRAINT "reconciliations_checked_by_fkey" FOREIGN KEY ("checked_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reconciliations" ADD CONSTRAINT "reconciliations_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_donor_id_fkey" FOREIGN KEY ("donor_id") REFERENCES "donors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "updates" ADD CONSTRAINT "updates_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "updates" ADD CONSTRAINT "updates_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_redacted_from_fkey" FOREIGN KEY ("redacted_from") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
