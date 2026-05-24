-- Phase 1: case-centered foundation
-- Adds operational workflow fields to BookingJob, expands Alert ownership/context,
-- and introduces enums needed for case/evidence/finalization tracking.

-- Create enums
DO $$ BEGIN
  CREATE TYPE "CaseStage" AS ENUM ('INTAKE', 'WAITING_INFO', 'INSPECTION_ACTIVE', 'EVIDENCE_PROCESSING', 'FINAL_REVIEW', 'COMPLETED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "CaseSubstatus" AS ENUM ('NEW_REQUEST', 'BOOKING_CREATED', 'PENDING_SUPPLIER_INFO', 'INSPECTION_SCHEDULED', 'PHOTOS_INCOMING', 'CLOUD_UPLOADED', 'VERIFYCARGO_UPLOADED', 'FINAL_FORM_PENDING', 'DONE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ChatApp" AS ENUM ('ZALO', 'WECHAT', 'WHATSAPP', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "EvidenceStatus" AS ENUM ('NOT_STARTED', 'INCOMING', 'REVIEWING', 'READY');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "FilePipelineStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "FinalizationStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'READY', 'COMPLETED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Expand existing AlertType enum with operational alert variants
ALTER TYPE "AlertType" ADD VALUE IF NOT EXISTS 'MISSING_SUPPLIER_INFO';
ALTER TYPE "AlertType" ADD VALUE IF NOT EXISTS 'INSPECTOR_NOT_ASSIGNED';
ALTER TYPE "AlertType" ADD VALUE IF NOT EXISTS 'NO_PHOTOS_RECEIVED';
ALTER TYPE "AlertType" ADD VALUE IF NOT EXISTS 'CLOUD_UPLOAD_PENDING';
ALTER TYPE "AlertType" ADD VALUE IF NOT EXISTS 'VERIFYCARGO_PENDING';
ALTER TYPE "AlertType" ADD VALUE IF NOT EXISTS 'FINAL_FORM_INCOMPLETE';
ALTER TYPE "AlertType" ADD VALUE IF NOT EXISTS 'CASE_OVERDUE';
ALTER TYPE "AlertType" ADD VALUE IF NOT EXISTS 'PAYMENT_MISMATCH';

-- BookingJob additions
ALTER TABLE "BookingJob"
  ADD COLUMN IF NOT EXISTS "leadInspectorId" TEXT,
  ADD COLUMN IF NOT EXISTS "raPtOwnerUserId" TEXT,
  ADD COLUMN IF NOT EXISTS "currentOwnerUserId" TEXT,
  ADD COLUMN IF NOT EXISTS "supplierName" TEXT,
  ADD COLUMN IF NOT EXISTS "sourceChannel" "ExternalSubmissionChannel",
  ADD COLUMN IF NOT EXISTS "externalRequestRef" TEXT,
  ADD COLUMN IF NOT EXISTS "caseStage" "CaseStage" NOT NULL DEFAULT 'INTAKE',
  ADD COLUMN IF NOT EXISTS "caseSubstatus" "CaseSubstatus" NOT NULL DEFAULT 'NEW_REQUEST',
  ADD COLUMN IF NOT EXISTS "chatApp" "ChatApp",
  ADD COLUMN IF NOT EXISTS "chatGroupRef" TEXT,
  ADD COLUMN IF NOT EXISTS "evidenceStatus" "EvidenceStatus" NOT NULL DEFAULT 'NOT_STARTED',
  ADD COLUMN IF NOT EXISTS "cloudUploadStatus" "FilePipelineStatus" NOT NULL DEFAULT 'NOT_STARTED',
  ADD COLUMN IF NOT EXISTS "verifycargoStatus" "FilePipelineStatus" NOT NULL DEFAULT 'NOT_STARTED',
  ADD COLUMN IF NOT EXISTS "finalizationStatus" "FinalizationStatus" NOT NULL DEFAULT 'NOT_STARTED',
  ADD COLUMN IF NOT EXISTS "nextAction" TEXT,
  ADD COLUMN IF NOT EXISTS "lastCheckInAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "isBlocked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "blockedReason" TEXT,
  ADD COLUMN IF NOT EXISTS "doneAt" TIMESTAMP(3);

-- Alert additions
ALTER TABLE "Alert"
  ADD COLUMN IF NOT EXISTS "ownerUserId" TEXT,
  ADD COLUMN IF NOT EXISTS "dueAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "contextJson" JSONB;

-- Foreign keys
DO $$ BEGIN
  ALTER TABLE "BookingJob"
    ADD CONSTRAINT "BookingJob_leadInspectorId_fkey"
    FOREIGN KEY ("leadInspectorId") REFERENCES "Inspector"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "BookingJob"
    ADD CONSTRAINT "BookingJob_raPtOwnerUserId_fkey"
    FOREIGN KEY ("raPtOwnerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "BookingJob"
    ADD CONSTRAINT "BookingJob_currentOwnerUserId_fkey"
    FOREIGN KEY ("currentOwnerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Alert"
    ADD CONSTRAINT "Alert_ownerUserId_fkey"
    FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_leadInspectorId_idx" ON "BookingJob"("organizationId", "leadInspectorId");
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_raPtOwnerUserId_idx" ON "BookingJob"("organizationId", "raPtOwnerUserId");
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_currentOwnerUserId_idx" ON "BookingJob"("organizationId", "currentOwnerUserId");
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_caseStage_idx" ON "BookingJob"("organizationId", "caseStage");
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_caseSubstatus_idx" ON "BookingJob"("organizationId", "caseSubstatus");
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_chatApp_idx" ON "BookingJob"("organizationId", "chatApp");
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_evidenceStatus_idx" ON "BookingJob"("organizationId", "evidenceStatus");
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_verifycargoStatus_idx" ON "BookingJob"("organizationId", "verifycargoStatus");
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_finalizationStatus_idx" ON "BookingJob"("organizationId", "finalizationStatus");
CREATE INDEX IF NOT EXISTS "BookingJob_organizationId_isBlocked_idx" ON "BookingJob"("organizationId", "isBlocked");
CREATE INDEX IF NOT EXISTS "Alert_organizationId_ownerUserId_idx" ON "Alert"("organizationId", "ownerUserId");
CREATE INDEX IF NOT EXISTS "Alert_organizationId_dueAt_idx" ON "Alert"("organizationId", "dueAt");
