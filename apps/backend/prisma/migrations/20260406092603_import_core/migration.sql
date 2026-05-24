-- CreateEnum
CREATE TYPE "ImportSourceType" AS ENUM ('SOURCE_1', 'SOURCE_2', 'SOURCE_3', 'MANUAL', 'MANUAL_BULK');

-- CreateEnum
CREATE TYPE "ImportBatchStatus" AS ENUM ('UPLOADED', 'VALIDATING', 'READY_TO_COMMIT', 'IMPORTED', 'FAILED', 'ABORTED');

-- CreateEnum
CREATE TYPE "ImportRowValidationStatus" AS ENUM ('PENDING', 'VALID', 'INVALID', 'MATCHED', 'DUPLICATE');

-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "sourceType" "ImportSourceType" NOT NULL,
    "fileName" TEXT,
    "fileUrl" TEXT,
    "totalRows" INTEGER,
    "successRows" INTEGER,
    "errorRows" INTEGER,
    "importedByUserId" TEXT,
    "importStatus" "ImportBatchStatus" NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "summaryJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportBatchRow" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "importBatchId" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "sourceRecordKey" TEXT,
    "rawPayloadJson" JSONB NOT NULL,
    "normalizedPayloadJson" JSONB,
    "validationStatus" "ImportRowValidationStatus" NOT NULL,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImportBatchRow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ImportBatch_organizationId_sourceType_idx" ON "ImportBatch"("organizationId", "sourceType");

-- CreateIndex
CREATE INDEX "ImportBatch_organizationId_importStatus_idx" ON "ImportBatch"("organizationId", "importStatus");

-- CreateIndex
CREATE INDEX "ImportBatch_organizationId_createdAt_idx" ON "ImportBatch"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "ImportBatchRow_organizationId_importBatchId_idx" ON "ImportBatchRow"("organizationId", "importBatchId");

-- CreateIndex
CREATE INDEX "ImportBatchRow_organizationId_validationStatus_idx" ON "ImportBatchRow"("organizationId", "validationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "ImportBatchRow_importBatchId_rowNumber_key" ON "ImportBatchRow"("importBatchId", "rowNumber");

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_importedByUserId_fkey" FOREIGN KEY ("importedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatchRow" ADD CONSTRAINT "ImportBatchRow_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatchRow" ADD CONSTRAINT "ImportBatchRow_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
