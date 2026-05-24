-- CreateEnum
CREATE TYPE "PermissionRole" AS ENUM ('SUPER_ADMIN', 'OPS_ADMIN', 'OPS_EDITOR', 'OPS_VIEWER', 'FINANCE_ADMIN', 'FINANCE_REVIEWER', 'INSPECTOR_PORTAL');

-- CreateEnum
CREATE TYPE "AppPermission" AS ENUM ('BOARD_VIEW', 'BOARD_MANAGE', 'BOOKING_VIEW', 'BOOKING_EDIT', 'BOOKING_WORKFLOW_TRANSITION', 'PAYMENT_REVIEW_COORDINATOR', 'PAYMENT_REVIEW_FINANCE', 'MASTER_DATA_MANAGE', 'WORKSPACE_MANAGE');

-- CreateEnum
CREATE TYPE "PermissionScope" AS ENUM ('GLOBAL');

-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "permissionRole" "PermissionRole";

-- CreateTable
CREATE TABLE IF NOT EXISTS "UserPermissionGrant" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "permission" "AppPermission" NOT NULL,
    "granted" BOOLEAN NOT NULL DEFAULT true,
    "scope" "PermissionScope" NOT NULL DEFAULT 'GLOBAL',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPermissionGrant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "UserPermissionGrant_organizationId_userId_idx" ON "UserPermissionGrant"("organizationId", "userId");
CREATE INDEX IF NOT EXISTS "UserPermissionGrant_organizationId_permission_idx" ON "UserPermissionGrant"("organizationId", "permission");
CREATE UNIQUE INDEX IF NOT EXISTS "UserPermissionGrant_organizationId_userId_permission_scope_key" ON "UserPermissionGrant"("organizationId", "userId", "permission", "scope");

DO $$ BEGIN
ALTER TABLE "UserPermissionGrant" ADD CONSTRAINT "UserPermissionGrant_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "UserPermissionGrant" ADD CONSTRAINT "UserPermissionGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;
