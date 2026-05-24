-- Manual additive migration for BoardRecordCustomValue
CREATE TABLE "BoardRecordCustomValue" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "bookingJobId" TEXT NOT NULL,
    "columnDefinitionId" TEXT NOT NULL,
    "valueJson" JSONB,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BoardRecordCustomValue_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "BoardRecordCustomValue_organizationId_bookingJobId_idx" ON "BoardRecordCustomValue"("organizationId", "bookingJobId");
CREATE INDEX "BoardRecordCustomValue_organizationId_columnDefinitionId_idx" ON "BoardRecordCustomValue"("organizationId", "columnDefinitionId");
CREATE INDEX "BoardRecordCustomValue_organizationId_createdByUserId_idx" ON "BoardRecordCustomValue"("organizationId", "createdByUserId");
CREATE UNIQUE INDEX "BoardRecordCustomValue_organizationId_bookingJobId_columnDe_key" ON "BoardRecordCustomValue"("organizationId", "bookingJobId", "columnDefinitionId");

ALTER TABLE "BoardRecordCustomValue" ADD CONSTRAINT "BoardRecordCustomValue_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BoardRecordCustomValue" ADD CONSTRAINT "BoardRecordCustomValue_bookingJobId_fkey" FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BoardRecordCustomValue" ADD CONSTRAINT "BoardRecordCustomValue_columnDefinitionId_fkey" FOREIGN KEY ("columnDefinitionId") REFERENCES "BoardColumnDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BoardRecordCustomValue" ADD CONSTRAINT "BoardRecordCustomValue_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
