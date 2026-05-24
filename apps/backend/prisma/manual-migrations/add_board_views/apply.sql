-- Manual additive migration for BoardView
CREATE TYPE "BoardViewVisibility" AS ENUM ('PERSONAL', 'SHARED', 'SYSTEM');

CREATE TABLE "BoardView" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "boardType" "BoardType" NOT NULL,
    "name" TEXT NOT NULL,
    "visibility" "BoardViewVisibility" NOT NULL DEFAULT 'PERSONAL',
    "ownerUserId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "stateJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BoardView_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "BoardView_organizationId_boardType_visibility_idx" ON "BoardView"("organizationId", "boardType", "visibility");
CREATE INDEX "BoardView_organizationId_boardType_ownerUserId_idx" ON "BoardView"("organizationId", "boardType", "ownerUserId");
CREATE INDEX "BoardView_organizationId_boardType_isDefault_idx" ON "BoardView"("organizationId", "boardType", "isDefault");

ALTER TABLE "BoardView" ADD CONSTRAINT "BoardView_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BoardView" ADD CONSTRAINT "BoardView_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
