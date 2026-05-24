-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('NEW', 'IMPORTED', 'MATCHING_PENDING', 'READY_FOR_ASSIGNMENT', 'IN_INSPECTION', 'COST_PENDING', 'PENDING_APPROVAL', 'APPROVED', 'PAID', 'CLOSED');

-- CreateEnum
CREATE TYPE "MatchingStatus" AS ENUM ('NOT_CHECKED', 'MATCHED', 'PARTIAL_MATCH', 'MISMATCH');

-- CreateEnum
CREATE TYPE "BookingAssignmentStatus" AS ENUM ('NOT_ASSIGNED', 'PARTIAL_ASSIGNED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "BookingApprovalStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING_COORDINATOR_REVIEW', 'PENDING_FINANCE_REVIEW', 'APPROVED', 'REJECTED', 'PAID');

-- CreateEnum
CREATE TYPE "CostStatus" AS ENUM ('NOT_STARTED', 'PARTIAL', 'READY', 'REVIEWING', 'FINALIZED');

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ContainerStatus" AS ENUM ('NEW', 'MATCHED', 'PARTIAL_MATCH', 'MISMATCH', 'INSPECTING', 'COMPLETED', 'CLOSED');

-- CreateEnum
CREATE TYPE "SourcePresenceStatus" AS ENUM ('PRESENT', 'MISSING', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "MatchType" AS ENUM ('BOOKING_CONTAINER_COUNT', 'BOOKING_DATE', 'INVOICE_DATE', 'CONTAINER_LIST', 'MANUAL_REVIEW');

-- AlterTable
ALTER TABLE "ImportBatchRow" ADD COLUMN     "linkedBookingJobId" TEXT;

-- CreateTable
CREATE TABLE "BookingJob" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "coordinatorUserId" TEXT,
    "referenceNo" TEXT,
    "bookingNumber" TEXT NOT NULL,
    "sourceReference" TEXT,
    "country" TEXT,
    "city" TEXT,
    "inspectionDateLast" TIMESTAMP(3),
    "totalItems" INTEGER,
    "totalContainers" INTEGER,
    "bookingStatus" "BookingStatus" NOT NULL,
    "matchingStatus" "MatchingStatus" NOT NULL,
    "assignmentStatus" "BookingAssignmentStatus" NOT NULL,
    "approvalStatus" "BookingApprovalStatus" NOT NULL,
    "costStatus" "CostStatus" NOT NULL,
    "riskLevel" "RiskLevel" NOT NULL,
    "totalCostUsd" DECIMAL(18,2),
    "totalCostRmb" DECIMAL(18,2),
    "totalCostClaimUsd" DECIMAL(18,2),
    "remarks" TEXT,
    "createdFromImportBatchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingJobContainer" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "bookingJobId" TEXT NOT NULL,
    "containerNumber" TEXT NOT NULL,
    "itemsCount" INTEGER,
    "inspectionDate" TIMESTAMP(3),
    "country" TEXT,
    "city" TEXT,
    "containerStatus" "ContainerStatus" NOT NULL,
    "source1Status" "SourcePresenceStatus",
    "source2MatchStatus" "MatchingStatus" NOT NULL,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingJobContainer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingJobSourceLink" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "bookingJobId" TEXT NOT NULL,
    "sourceType" "ImportSourceType" NOT NULL,
    "sourceRecordKey" TEXT NOT NULL,
    "importBatchId" TEXT,
    "rawPayloadJson" JSONB NOT NULL,
    "normalizedPayloadJson" JSONB,
    "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingJobSourceLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingJobMatch" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "bookingJobId" TEXT NOT NULL,
    "bookingJobContainerId" TEXT,
    "matchType" "MatchType" NOT NULL,
    "sourceA" "ImportSourceType" NOT NULL,
    "sourceB" "ImportSourceType" NOT NULL,
    "matchStatus" "MatchingStatus" NOT NULL,
    "mismatchReason" TEXT,
    "matchedFieldsJson" JSONB,
    "mismatchedFieldsJson" JSONB,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingJobMatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_bookingNumber_idx" ON "BookingJob"("organizationId", "bookingNumber");

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_clientId_idx" ON "BookingJob"("organizationId", "clientId");

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_coordinatorUserId_idx" ON "BookingJob"("organizationId", "coordinatorUserId");

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_bookingStatus_idx" ON "BookingJob"("organizationId", "bookingStatus");

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_matchingStatus_idx" ON "BookingJob"("organizationId", "matchingStatus");

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_assignmentStatus_idx" ON "BookingJob"("organizationId", "assignmentStatus");

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_approvalStatus_idx" ON "BookingJob"("organizationId", "approvalStatus");

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_inspectionDateLast_idx" ON "BookingJob"("organizationId", "inspectionDateLast");

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_country_city_idx" ON "BookingJob"("organizationId", "country", "city");

-- CreateIndex
CREATE INDEX "BookingJob_organizationId_riskLevel_idx" ON "BookingJob"("organizationId", "riskLevel");

-- CreateIndex
CREATE INDEX "BookingJobContainer_organizationId_containerNumber_idx" ON "BookingJobContainer"("organizationId", "containerNumber");

-- CreateIndex
CREATE INDEX "BookingJobContainer_organizationId_bookingJobId_idx" ON "BookingJobContainer"("organizationId", "bookingJobId");

-- CreateIndex
CREATE INDEX "BookingJobContainer_organizationId_source2MatchStatus_idx" ON "BookingJobContainer"("organizationId", "source2MatchStatus");

-- CreateIndex
CREATE INDEX "BookingJobContainer_organizationId_inspectionDate_idx" ON "BookingJobContainer"("organizationId", "inspectionDate");

-- CreateIndex
CREATE UNIQUE INDEX "BookingJobContainer_organizationId_bookingJobId_containerNu_key" ON "BookingJobContainer"("organizationId", "bookingJobId", "containerNumber");

-- CreateIndex
CREATE INDEX "BookingJobSourceLink_organizationId_bookingJobId_idx" ON "BookingJobSourceLink"("organizationId", "bookingJobId");

-- CreateIndex
CREATE INDEX "BookingJobSourceLink_organizationId_sourceType_sourceRecord_idx" ON "BookingJobSourceLink"("organizationId", "sourceType", "sourceRecordKey");

-- CreateIndex
CREATE INDEX "BookingJobMatch_organizationId_bookingJobId_idx" ON "BookingJobMatch"("organizationId", "bookingJobId");

-- CreateIndex
CREATE INDEX "BookingJobMatch_organizationId_bookingJobContainerId_idx" ON "BookingJobMatch"("organizationId", "bookingJobContainerId");

-- CreateIndex
CREATE INDEX "BookingJobMatch_organizationId_matchStatus_idx" ON "BookingJobMatch"("organizationId", "matchStatus");

-- CreateIndex
CREATE INDEX "BookingJobMatch_organizationId_matchType_idx" ON "BookingJobMatch"("organizationId", "matchType");

-- CreateIndex
CREATE INDEX "ImportBatchRow_organizationId_linkedBookingJobId_idx" ON "ImportBatchRow"("organizationId", "linkedBookingJobId");

-- AddForeignKey
ALTER TABLE "ImportBatchRow" ADD CONSTRAINT "ImportBatchRow_linkedBookingJobId_fkey" FOREIGN KEY ("linkedBookingJobId") REFERENCES "BookingJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJob" ADD CONSTRAINT "BookingJob_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJob" ADD CONSTRAINT "BookingJob_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJob" ADD CONSTRAINT "BookingJob_coordinatorUserId_fkey" FOREIGN KEY ("coordinatorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJob" ADD CONSTRAINT "BookingJob_createdFromImportBatchId_fkey" FOREIGN KEY ("createdFromImportBatchId") REFERENCES "ImportBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJobContainer" ADD CONSTRAINT "BookingJobContainer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJobContainer" ADD CONSTRAINT "BookingJobContainer_bookingJobId_fkey" FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJobSourceLink" ADD CONSTRAINT "BookingJobSourceLink_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJobSourceLink" ADD CONSTRAINT "BookingJobSourceLink_bookingJobId_fkey" FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJobSourceLink" ADD CONSTRAINT "BookingJobSourceLink_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJobMatch" ADD CONSTRAINT "BookingJobMatch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJobMatch" ADD CONSTRAINT "BookingJobMatch_bookingJobId_fkey" FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJobMatch" ADD CONSTRAINT "BookingJobMatch_bookingJobContainerId_fkey" FOREIGN KEY ("bookingJobContainerId") REFERENCES "BookingJobContainer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingJobMatch" ADD CONSTRAINT "BookingJobMatch_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
