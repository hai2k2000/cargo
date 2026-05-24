-- Phase 4.5: workforce-capable payment requests

DO $$ BEGIN
  CREATE TYPE "PaymentPayeeType" AS ENUM ('INSPECTOR', 'USER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "PaymentRequest"
  ADD COLUMN IF NOT EXISTS "payeeUserId" TEXT,
  ADD COLUMN IF NOT EXISTS "payeeType" "PaymentPayeeType" NOT NULL DEFAULT 'INSPECTOR';

DO $$ BEGIN
  ALTER TABLE "PaymentRequest"
    ALTER COLUMN "inspectorId" DROP NOT NULL;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "PaymentRequest"
    ADD CONSTRAINT "PaymentRequest_payeeUserId_fkey"
    FOREIGN KEY ("payeeUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "PaymentRequest_organizationId_payeeUserId_idx" ON "PaymentRequest"("organizationId", "payeeUserId");
CREATE INDEX IF NOT EXISTS "PaymentRequest_organizationId_payeeType_idx" ON "PaymentRequest"("organizationId", "payeeType");
