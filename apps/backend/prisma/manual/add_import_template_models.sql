-- CreateEnum
CREATE TYPE "ClientPreApprovedMode" AS ENUM ('YES', 'NO', 'SOME', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ClientPolicyScope" AS ENUM ('CLIENT', 'CLIENT_ACCOUNT', 'CLIENT_PARTNER');

-- CreateEnum
CREATE TYPE "ClientUserRole" AS ENUM ('ACCOUNT_MANAGER', 'COORDINATOR', 'ASSISTANT_MANAGER', 'FINANCE', 'REVIEWER', 'ADMIN');

-- DropIndex
DROP INDEX "PaymentRequest_organizationId_payeeType_idx";

-- DropIndex
DROP INDEX "PaymentRequest_organizationId_payeeUserId_idx";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "normalizedFullName" TEXT;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "accountManagerUserId" TEXT,
ADD COLUMN     "normalizedName" TEXT;

-- AlterTable
ALTER TABLE "Inspector" ADD COLUMN     "normalizedFullName" TEXT;

-- AlterTable
ALTER TABLE "ClientPartner" ADD COLUMN     "normalizedCompanyName" TEXT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ClientLocation" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "ClientAccount" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "status" "ClientStatus" NOT NULL DEFAULT 'ACTIVE',
    "accountManagerUserId" TEXT,
    "notes" TEXT,
    "rawSource" TEXT,
    "sourceRowRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientPolicy" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "clientAccountId" TEXT,
    "clientPartnerId" TEXT,
    "scope" "ClientPolicyScope" NOT NULL DEFAULT 'CLIENT',
    "policyType" TEXT NOT NULL,
    "preApprovedMode" "ClientPreApprovedMode",
    "instructions" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffProfile" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "country" TEXT,
    "jobTitle" TEXT,
    "mainTasks" TEXT,
    "hasLaborContract" BOOLEAN,
    "paymentMethodDefault" TEXT,
    "salaryLocal" DECIMAL(18,2),
    "salaryUsd" DECIMAL(18,2),
    "overtimeRule" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientUserAssignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "clientAccountId" TEXT,
    "userId" TEXT NOT NULL,
    "role" "ClientUserRole" NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientUserAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClientAccount_organizationId_clientId_idx" ON "ClientAccount"("organizationId", "clientId");

-- CreateIndex
CREATE INDEX "ClientAccount_organizationId_accountManagerUserId_idx" ON "ClientAccount"("organizationId", "accountManagerUserId");

-- CreateIndex
CREATE INDEX "ClientAccount_organizationId_status_idx" ON "ClientAccount"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ClientAccount_organizationId_clientId_normalizedName_key" ON "ClientAccount"("organizationId", "clientId", "normalizedName");

-- CreateIndex
CREATE INDEX "ClientPolicy_organizationId_clientId_idx" ON "ClientPolicy"("organizationId", "clientId");

-- CreateIndex
CREATE INDEX "ClientPolicy_organizationId_clientAccountId_idx" ON "ClientPolicy"("organizationId", "clientAccountId");

-- CreateIndex
CREATE INDEX "ClientPolicy_organizationId_clientPartnerId_idx" ON "ClientPolicy"("organizationId", "clientPartnerId");

-- CreateIndex
CREATE INDEX "ClientPolicy_organizationId_scope_policyType_idx" ON "ClientPolicy"("organizationId", "scope", "policyType");

-- CreateIndex
CREATE UNIQUE INDEX "StaffProfile_userId_key" ON "StaffProfile"("userId");

-- CreateIndex
CREATE INDEX "StaffProfile_organizationId_country_idx" ON "StaffProfile"("organizationId", "country");

-- CreateIndex
CREATE INDEX "StaffProfile_organizationId_jobTitle_idx" ON "StaffProfile"("organizationId", "jobTitle");

-- CreateIndex
CREATE UNIQUE INDEX "StaffProfile_organizationId_userId_key" ON "StaffProfile"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "ClientUserAssignment_organizationId_userId_idx" ON "ClientUserAssignment"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "ClientUserAssignment_organizationId_clientId_idx" ON "ClientUserAssignment"("organizationId", "clientId");

-- CreateIndex
CREATE INDEX "ClientUserAssignment_organizationId_clientAccountId_idx" ON "ClientUserAssignment"("organizationId", "clientAccountId");

-- CreateIndex
CREATE INDEX "ClientUserAssignment_organizationId_role_idx" ON "ClientUserAssignment"("organizationId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "ClientUserAssignment_organizationId_clientId_clientAccountI_key" ON "ClientUserAssignment"("organizationId", "clientId", "clientAccountId", "userId", "role");

-- CreateIndex
CREATE INDEX "User_organizationId_normalizedFullName_idx" ON "User"("organizationId", "normalizedFullName");

-- CreateIndex
CREATE INDEX "Client_organizationId_normalizedName_idx" ON "Client"("organizationId", "normalizedName");

-- CreateIndex
CREATE INDEX "Client_organizationId_accountManagerUserId_idx" ON "Client"("organizationId", "accountManagerUserId");

-- CreateIndex
CREATE INDEX "Inspector_organizationId_normalizedFullName_idx" ON "Inspector"("organizationId", "normalizedFullName");

-- CreateIndex
CREATE INDEX "ClientPartner_organizationId_normalizedCompanyName_idx" ON "ClientPartner"("organizationId", "normalizedCompanyName");

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_accountManagerUserId_fkey" FOREIGN KEY ("accountManagerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientAccount" ADD CONSTRAINT "ClientAccount_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientAccount" ADD CONSTRAINT "ClientAccount_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientAccount" ADD CONSTRAINT "ClientAccount_accountManagerUserId_fkey" FOREIGN KEY ("accountManagerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientPolicy" ADD CONSTRAINT "ClientPolicy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientPolicy" ADD CONSTRAINT "ClientPolicy_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientPolicy" ADD CONSTRAINT "ClientPolicy_clientAccountId_fkey" FOREIGN KEY ("clientAccountId") REFERENCES "ClientAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientPolicy" ADD CONSTRAINT "ClientPolicy_clientPartnerId_fkey" FOREIGN KEY ("clientPartnerId") REFERENCES "ClientPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffProfile" ADD CONSTRAINT "StaffProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffProfile" ADD CONSTRAINT "StaffProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientUserAssignment" ADD CONSTRAINT "ClientUserAssignment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientUserAssignment" ADD CONSTRAINT "ClientUserAssignment_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientUserAssignment" ADD CONSTRAINT "ClientUserAssignment_clientAccountId_fkey" FOREIGN KEY ("clientAccountId") REFERENCES "ClientAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientUserAssignment" ADD CONSTRAINT "ClientUserAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

