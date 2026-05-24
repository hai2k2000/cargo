-- Phase 2: case participants foundation

DO $$ BEGIN
  CREATE TYPE "ParticipantType" AS ENUM ('USER', 'INSPECTOR');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "CaseParticipantRole" AS ENUM ('COORDINATOR', 'LEAD_INSPECTOR', 'SUPPORT_INSPECTOR', 'RA', 'PT', 'REVIEWER', 'FINANCE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "CaseParticipantStatus" AS ENUM ('ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "CaseParticipant" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "bookingJobId" TEXT NOT NULL,
  "userId" TEXT,
  "inspectorId" TEXT,
  "participantType" "ParticipantType" NOT NULL,
  "role" "CaseParticipantRole" NOT NULL,
  "status" "CaseParticipantStatus" NOT NULL DEFAULT 'ASSIGNED',
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "assignedAt" TIMESTAMP(3),
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CaseParticipant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CaseParticipant_organizationId_bookingJobId_idx" ON "CaseParticipant"("organizationId", "bookingJobId");
CREATE INDEX IF NOT EXISTS "CaseParticipant_organizationId_userId_idx" ON "CaseParticipant"("organizationId", "userId");
CREATE INDEX IF NOT EXISTS "CaseParticipant_organizationId_inspectorId_idx" ON "CaseParticipant"("organizationId", "inspectorId");
CREATE INDEX IF NOT EXISTS "CaseParticipant_organizationId_role_idx" ON "CaseParticipant"("organizationId", "role");
CREATE INDEX IF NOT EXISTS "CaseParticipant_organizationId_status_idx" ON "CaseParticipant"("organizationId", "status");

DO $$ BEGIN
  ALTER TABLE "CaseParticipant"
    ADD CONSTRAINT "CaseParticipant_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CaseParticipant"
    ADD CONSTRAINT "CaseParticipant_bookingJobId_fkey"
    FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CaseParticipant"
    ADD CONSTRAINT "CaseParticipant_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CaseParticipant"
    ADD CONSTRAINT "CaseParticipant_inspectorId_fkey"
    FOREIGN KEY ("inspectorId") REFERENCES "Inspector"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
