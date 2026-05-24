-- Manual additive migration for BoardColumnDefinition archive support
ALTER TABLE "BoardColumnDefinition"
  ADD COLUMN "isArchived" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "archivedAt" TIMESTAMP(3);
