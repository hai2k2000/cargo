-- Phase 3: case work items foundation

DO $$ BEGIN
  CREATE TYPE "CaseTaskType" AS ENUM (
    'RECEIVE_REQUEST',
    'CREATE_BOOKING',
    'COLLECT_SUPPLIER_INFO',
    'ASSIGN_INSPECTOR',
    'ONSITE_INSPECTION',
    'PHOTO_REVIEW',
    'CLOUD_UPLOAD',
    'VERIFYCARGO_UPLOAD',
    'FINAL_FORM_COMPLETION'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "WorkItemStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "CaseWorkItem" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "bookingJobId" TEXT NOT NULL,
  "caseParticipantId" TEXT,
  "assignmentId" TEXT,
  "taskType" "CaseTaskType" NOT NULL,
  "taskLabel" TEXT NOT NULL,
  "status" "WorkItemStatus" NOT NULL DEFAULT 'PENDING',
  "quantity" DECIMAL(18,2),
  "unit" TEXT,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "metadataJson" JSONB,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CaseWorkItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CaseWorkItem_organizationId_bookingJobId_idx" ON "CaseWorkItem"("organizationId", "bookingJobId");
CREATE INDEX IF NOT EXISTS "CaseWorkItem_organizationId_caseParticipantId_idx" ON "CaseWorkItem"("organizationId", "caseParticipantId");
CREATE INDEX IF NOT EXISTS "CaseWorkItem_organizationId_assignmentId_idx" ON "CaseWorkItem"("organizationId", "assignmentId");
CREATE INDEX IF NOT EXISTS "CaseWorkItem_organizationId_taskType_idx" ON "CaseWorkItem"("organizationId", "taskType");
CREATE INDEX IF NOT EXISTS "CaseWorkItem_organizationId_status_idx" ON "CaseWorkItem"("organizationId", "status");

DO $$ BEGIN
  ALTER TABLE "CaseWorkItem"
    ADD CONSTRAINT "CaseWorkItem_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CaseWorkItem"
    ADD CONSTRAINT "CaseWorkItem_bookingJobId_fkey"
    FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CaseWorkItem"
    ADD CONSTRAINT "CaseWorkItem_caseParticipantId_fkey"
    FOREIGN KEY ("caseParticipantId") REFERENCES "CaseParticipant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CaseWorkItem"
    ADD CONSTRAINT "CaseWorkItem_assignmentId_fkey"
    FOREIGN KEY ("assignmentId") REFERENCES "InspectionAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
