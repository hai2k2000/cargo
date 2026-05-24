-- CreateEnum
CREATE TYPE "ClientStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "InspectorStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "PolicyStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "InspectorType" AS ENUM ('INSPECTOR', 'AGENT', 'FREELANCER', 'PARTNER');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('AVAILABLE', 'BUSY', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "RateType" AS ENUM ('PER_BOOKING', 'PER_DAY', 'PER_MAN_DAY', 'PER_CONTAINER', 'CUSTOM');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('PAYPAL', 'BANK_TRANSFER', 'CASH', 'OTHER');

-- CreateEnum
CREATE TYPE "PolicyAppliesTo" AS ENUM ('PAYMENT_REQUEST', 'COST_RECORD', 'BOOKING_JOB');

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "billingName" TEXT,
    "billingAddress" TEXT,
    "country" TEXT,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "status" "ClientStatus" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inspector" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "code" TEXT,
    "fullName" TEXT NOT NULL,
    "inspectorType" "InspectorType" NOT NULL,
    "country" TEXT,
    "city" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "idNumber" TEXT,
    "paypalEmail" TEXT,
    "bankAccountName" TEXT,
    "bankAccountNumber" TEXT,
    "bankName" TEXT,
    "paymentMethodDefault" "PaymentMethod",
    "currencyDefault" TEXT,
    "status" "InspectorStatus" NOT NULL,
    "availabilityStatus" "AvailabilityStatus",
    "strengthsText" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Inspector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspectorRate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "inspectorId" TEXT NOT NULL,
    "country" TEXT,
    "city" TEXT,
    "rateType" "RateType" NOT NULL,
    "currency" TEXT NOT NULL,
    "unitRate" DECIMAL(18,2) NOT NULL,
    "transportAllowance" DECIMAL(18,2),
    "mealAllowance" DECIMAL(18,2),
    "otRuleText" TEXT,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "status" "PolicyStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InspectorRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalPolicy" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "policyName" TEXT NOT NULL,
    "appliesTo" "PolicyAppliesTo" NOT NULL,
    "minAmount" DECIMAL(18,2),
    "maxAmount" DECIMAL(18,2),
    "country" TEXT,
    "clientId" TEXT,
    "requiresCoordinatorReview" BOOLEAN NOT NULL DEFAULT true,
    "requiresFinanceReview" BOOLEAN NOT NULL DEFAULT true,
    "requiresManagerReview" BOOLEAN NOT NULL DEFAULT false,
    "status" "PolicyStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApprovalPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSetting" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "settingKey" TEXT NOT NULL,
    "settingValueJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Client_organizationId_name_idx" ON "Client"("organizationId", "name");

-- CreateIndex
CREATE INDEX "Client_organizationId_status_idx" ON "Client"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Client_organizationId_code_key" ON "Client"("organizationId", "code");

-- CreateIndex
CREATE INDEX "Inspector_organizationId_fullName_idx" ON "Inspector"("organizationId", "fullName");

-- CreateIndex
CREATE INDEX "Inspector_organizationId_country_city_idx" ON "Inspector"("organizationId", "country", "city");

-- CreateIndex
CREATE INDEX "Inspector_organizationId_status_idx" ON "Inspector"("organizationId", "status");

-- CreateIndex
CREATE INDEX "Inspector_organizationId_availabilityStatus_idx" ON "Inspector"("organizationId", "availabilityStatus");

-- CreateIndex
CREATE UNIQUE INDEX "Inspector_organizationId_code_key" ON "Inspector"("organizationId", "code");

-- CreateIndex
CREATE INDEX "InspectorRate_organizationId_inspectorId_idx" ON "InspectorRate"("organizationId", "inspectorId");

-- CreateIndex
CREATE INDEX "InspectorRate_organizationId_country_city_idx" ON "InspectorRate"("organizationId", "country", "city");

-- CreateIndex
CREATE INDEX "InspectorRate_organizationId_effectiveFrom_effectiveTo_idx" ON "InspectorRate"("organizationId", "effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE INDEX "ApprovalPolicy_organizationId_appliesTo_status_idx" ON "ApprovalPolicy"("organizationId", "appliesTo", "status");

-- CreateIndex
CREATE INDEX "ApprovalPolicy_organizationId_clientId_idx" ON "ApprovalPolicy"("organizationId", "clientId");

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_organizationId_settingKey_key" ON "SystemSetting"("organizationId", "settingKey");

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inspector" ADD CONSTRAINT "Inspector_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectorRate" ADD CONSTRAINT "InspectorRate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectorRate" ADD CONSTRAINT "InspectorRate_inspectorId_fkey" FOREIGN KEY ("inspectorId") REFERENCES "Inspector"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalPolicy" ADD CONSTRAINT "ApprovalPolicy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalPolicy" ADD CONSTRAINT "ApprovalPolicy_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SystemSetting" ADD CONSTRAINT "SystemSetting_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
