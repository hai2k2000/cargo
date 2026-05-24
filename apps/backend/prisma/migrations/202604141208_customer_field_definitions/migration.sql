-- Customer-specific fields for board/import flows

ALTER TABLE "BookingJob"
  ADD COLUMN IF NOT EXISTS "customFieldsJson" JSONB;

CREATE TABLE IF NOT EXISTS "CustomerFieldDefinition" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "fieldKey" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "dataType" TEXT NOT NULL,
  "isRequired" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "orderIndex" INTEGER NOT NULL DEFAULT 0,
  "placeholder" TEXT,
  "helpText" TEXT,
  "aliasesJson" JSONB,
  "optionsJson" JSONB,
  "settingsJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomerFieldDefinition_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CustomerFieldDefinition_customerId_fieldKey_key"
  ON "CustomerFieldDefinition"("customerId", "fieldKey");

CREATE INDEX IF NOT EXISTS "CustomerFieldDefinition_organizationId_customerId_isActive_idx"
  ON "CustomerFieldDefinition"("organizationId", "customerId", "isActive");

CREATE INDEX IF NOT EXISTS "CustomerFieldDefinition_organizationId_customerId_orderIndex_idx"
  ON "CustomerFieldDefinition"("organizationId", "customerId", "orderIndex");

DO $$ BEGIN
  ALTER TABLE "CustomerFieldDefinition"
    ADD CONSTRAINT "CustomerFieldDefinition_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CustomerFieldDefinition"
    ADD CONSTRAINT "CustomerFieldDefinition_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
