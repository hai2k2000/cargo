-- CreateEnum
CREATE TYPE "AssignmentRoleType" AS ENUM ('LEAD_INSPECTOR', 'SUPPORT_INSPECTOR', 'AGENT');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ASSIGNED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "InspectionAssignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "bookingJobId" TEXT NOT NULL,
    "inspectorId" TEXT NOT NULL,
    "assignedByUserId" TEXT,
    "roleType" "AssignmentRoleType" NOT NULL,
    "assignmentStatus" "AssignmentStatus" NOT NULL,
    "assignedDate" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "noOfDays" DECIMAL(10,2),
    "manDays" DECIMAL(10,2),
    "otHours" DECIMAL(10,2),
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InspectionAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssignmentContainer" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "bookingJobContainerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssignmentContainer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssignmentWorkLog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "workDate" TIMESTAMP(3) NOT NULL,
    "noOfDays" DECIMAL(10,2),
    "manDays" DECIMAL(10,2),
    "otHours" DECIMAL(10,2),
    "city" TEXT,
    "remarks" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssignmentWorkLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InspectionAssignment_organizationId_bookingJobId_idx" ON "InspectionAssignment"("organizationId", "bookingJobId");

-- CreateIndex
CREATE INDEX "InspectionAssignment_organizationId_inspectorId_idx" ON "InspectionAssignment"("organizationId", "inspectorId");

-- CreateIndex
CREATE INDEX "InspectionAssignment_organizationId_assignmentStatus_idx" ON "InspectionAssignment"("organizationId", "assignmentStatus");

-- CreateIndex
CREATE INDEX "InspectionAssignment_organizationId_assignedDate_idx" ON "InspectionAssignment"("organizationId", "assignedDate");

-- CreateIndex
CREATE INDEX "InspectionAssignment_organizationId_completedAt_idx" ON "InspectionAssignment"("organizationId", "completedAt");

-- CreateIndex
CREATE INDEX "AssignmentContainer_organizationId_assignmentId_idx" ON "AssignmentContainer"("organizationId", "assignmentId");

-- CreateIndex
CREATE INDEX "AssignmentContainer_organizationId_bookingJobContainerId_idx" ON "AssignmentContainer"("organizationId", "bookingJobContainerId");

-- CreateIndex
CREATE UNIQUE INDEX "AssignmentContainer_assignmentId_bookingJobContainerId_key" ON "AssignmentContainer"("assignmentId", "bookingJobContainerId");

-- CreateIndex
CREATE INDEX "AssignmentWorkLog_organizationId_assignmentId_workDate_idx" ON "AssignmentWorkLog"("organizationId", "assignmentId", "workDate");

-- CreateIndex
CREATE INDEX "AssignmentWorkLog_organizationId_workDate_idx" ON "AssignmentWorkLog"("organizationId", "workDate");

-- AddForeignKey
ALTER TABLE "InspectionAssignment" ADD CONSTRAINT "InspectionAssignment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionAssignment" ADD CONSTRAINT "InspectionAssignment_bookingJobId_fkey" FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionAssignment" ADD CONSTRAINT "InspectionAssignment_inspectorId_fkey" FOREIGN KEY ("inspectorId") REFERENCES "Inspector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionAssignment" ADD CONSTRAINT "InspectionAssignment_assignedByUserId_fkey" FOREIGN KEY ("assignedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentContainer" ADD CONSTRAINT "AssignmentContainer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentContainer" ADD CONSTRAINT "AssignmentContainer_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "InspectionAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentContainer" ADD CONSTRAINT "AssignmentContainer_bookingJobContainerId_fkey" FOREIGN KEY ("bookingJobContainerId") REFERENCES "BookingJobContainer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentWorkLog" ADD CONSTRAINT "AssignmentWorkLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentWorkLog" ADD CONSTRAINT "AssignmentWorkLog_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "InspectionAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentWorkLog" ADD CONSTRAINT "AssignmentWorkLog_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
