-- Phase 4: payment items foundation

DO $$ BEGIN
  CREATE TYPE "PaymentFeeType" AS ENUM ('INSPECTION_FEE', 'COORDINATION_FEE', 'PHOTO_REVIEW_FEE', 'UPLOAD_FEE', 'TRANSPORT_FEE', 'OT_FEE', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentItemStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'PAID', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "PaymentItem" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "paymentRequestId" TEXT,
  "bookingJobId" TEXT NOT NULL,
  "caseParticipantId" TEXT,
  "caseWorkItemId" TEXT,
  "assignmentId" TEXT,
  "payeeUserId" TEXT,
  "payeeInspectorId" TEXT,
  "role" "CaseParticipantRole" NOT NULL,
  "feeType" "PaymentFeeType" NOT NULL,
  "description" TEXT NOT NULL,
  "quantity" DECIMAL(18,2),
  "unit" TEXT,
  "unitRate" DECIMAL(18,2),
  "currency" TEXT NOT NULL,
  "amount" DECIMAL(18,2) NOT NULL,
  "status" "PaymentItemStatus" NOT NULL DEFAULT 'DRAFT',
  "metadataJson" JSONB,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaymentItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PaymentItem_organizationId_paymentRequestId_idx" ON "PaymentItem"("organizationId", "paymentRequestId");
CREATE INDEX IF NOT EXISTS "PaymentItem_organizationId_bookingJobId_idx" ON "PaymentItem"("organizationId", "bookingJobId");
CREATE INDEX IF NOT EXISTS "PaymentItem_organizationId_caseParticipantId_idx" ON "PaymentItem"("organizationId", "caseParticipantId");
CREATE INDEX IF NOT EXISTS "PaymentItem_organizationId_caseWorkItemId_idx" ON "PaymentItem"("organizationId", "caseWorkItemId");
CREATE INDEX IF NOT EXISTS "PaymentItem_organizationId_role_idx" ON "PaymentItem"("organizationId", "role");
CREATE INDEX IF NOT EXISTS "PaymentItem_organizationId_feeType_idx" ON "PaymentItem"("organizationId", "feeType");
CREATE INDEX IF NOT EXISTS "PaymentItem_organizationId_status_idx" ON "PaymentItem"("organizationId", "status");

DO $$ BEGIN
  ALTER TABLE "PaymentItem"
    ADD CONSTRAINT "PaymentItem_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PaymentItem"
    ADD CONSTRAINT "PaymentItem_paymentRequestId_fkey"
    FOREIGN KEY ("paymentRequestId") REFERENCES "PaymentRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PaymentItem"
    ADD CONSTRAINT "PaymentItem_bookingJobId_fkey"
    FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PaymentItem"
    ADD CONSTRAINT "PaymentItem_caseParticipantId_fkey"
    FOREIGN KEY ("caseParticipantId") REFERENCES "CaseParticipant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PaymentItem"
    ADD CONSTRAINT "PaymentItem_caseWorkItemId_fkey"
    FOREIGN KEY ("caseWorkItemId") REFERENCES "CaseWorkItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PaymentItem"
    ADD CONSTRAINT "PaymentItem_assignmentId_fkey"
    FOREIGN KEY ("assignmentId") REFERENCES "InspectionAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PaymentItem"
    ADD CONSTRAINT "PaymentItem_payeeUserId_fkey"
    FOREIGN KEY ("payeeUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PaymentItem"
    ADD CONSTRAINT "PaymentItem_payeeInspectorId_fkey"
    FOREIGN KEY ("payeeInspectorId") REFERENCES "Inspector"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
