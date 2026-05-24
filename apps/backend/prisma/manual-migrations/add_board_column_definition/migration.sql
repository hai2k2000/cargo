-- CreateEnum
CREATE TYPE "BoardType" AS ENUM ('OPERATIONS');

-- CreateEnum
CREATE TYPE "BoardColumnLayer" AS ENUM ('CORE', 'CUSTOM', 'DERIVED');

-- CreateEnum
CREATE TYPE "BoardColumnScope" AS ENUM ('GLOBAL', 'CLIENT', 'REQUEST_TYPE', 'CLIENT_AND_REQUEST_TYPE');

-- CreateEnum
CREATE TYPE "BoardColumnType" AS ENUM ('TEXT', 'LONG_TEXT', 'SINGLE_SELECT', 'DATE', 'FILES', 'PERSON');

-- DropIndex
DROP INDEX "PaymentRequest_organizationId_payeeType_idx";

-- DropIndex
DROP INDEX "PaymentRequest_organizationId_payeeUserId_idx";

-- CreateTable
CREATE TABLE "BoardColumnDefinition" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "boardType" "BoardType" NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "type" "BoardColumnType" NOT NULL,
    "layer" "BoardColumnLayer" NOT NULL DEFAULT 'CUSTOM',
    "scope" "BoardColumnScope" NOT NULL DEFAULT 'GLOBAL',
    "required" BOOLEAN NOT NULL DEFAULT false,
    "readonly" BOOLEAN NOT NULL DEFAULT false,
    "defaultVisibility" BOOLEAN NOT NULL DEFAULT true,
    "sortable" BOOLEAN NOT NULL DEFAULT true,
    "filterable" BOOLEAN NOT NULL DEFAULT true,
    "hiddenByDefault" BOOLEAN NOT NULL DEFAULT false,
    "appliesToClientIdsJson" JSONB,
    "appliesToRequestTypesJson" JSONB,
    "optionsJson" JSONB,
    "validationJson" JSONB,
    "settingsJson" JSONB,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BoardColumnDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BoardColumnDefinition_organizationId_boardType_defaultVisib_idx" ON "BoardColumnDefinition"("organizationId", "boardType", "defaultVisibility");

-- CreateIndex
CREATE INDEX "BoardColumnDefinition_organizationId_boardType_scope_idx" ON "BoardColumnDefinition"("organizationId", "boardType", "scope");

-- CreateIndex
CREATE INDEX "BoardColumnDefinition_organizationId_createdByUserId_idx" ON "BoardColumnDefinition"("organizationId", "createdByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "BoardColumnDefinition_organizationId_boardType_key_key" ON "BoardColumnDefinition"("organizationId", "boardType", "key");

-- AddForeignKey
ALTER TABLE "BoardColumnDefinition" ADD CONSTRAINT "BoardColumnDefinition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoardColumnDefinition" ADD CONSTRAINT "BoardColumnDefinition_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

