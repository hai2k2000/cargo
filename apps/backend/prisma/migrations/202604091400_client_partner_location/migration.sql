-- Client partner + location master data for Monday-style linked supplier/location workflows.
CREATE TYPE "ClientPartnerType" AS ENUM ('SUPPLIER', 'FREIGHT_FORWARDER');
CREATE TYPE "ClientLocationType" AS ENUM ('FACTORY', 'FACTORY_WAREHOUSE', 'CFS');
CREATE TYPE "ClientEntityStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE "ClientPartner" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "partnerType" "ClientPartnerType" NOT NULL,
  "companyName" TEXT NOT NULL,
  "contactPerson" TEXT,
  "phone" TEXT,
  "email" TEXT,
  "address" TEXT,
  "country" TEXT,
  "city" TEXT,
  "notes" TEXT,
  "status" "ClientEntityStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClientPartner_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClientLocation" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "partnerId" TEXT,
  "locationType" "ClientLocationType" NOT NULL,
  "locationName" TEXT NOT NULL,
  "personInCharge" TEXT,
  "phone" TEXT,
  "email" TEXT,
  "address" TEXT,
  "country" TEXT,
  "city" TEXT,
  "notes" TEXT,
  "status" "ClientEntityStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClientLocation_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "BookingJob" ADD COLUMN "partnerId" TEXT;
ALTER TABLE "BookingJob" ADD COLUMN "locationId" TEXT;

CREATE INDEX "ClientPartner_organizationId_clientId_idx" ON "ClientPartner"("organizationId", "clientId");
CREATE INDEX "ClientPartner_organizationId_partnerType_idx" ON "ClientPartner"("organizationId", "partnerType");
CREATE INDEX "ClientPartner_organizationId_status_idx" ON "ClientPartner"("organizationId", "status");
CREATE INDEX "ClientPartner_organizationId_companyName_idx" ON "ClientPartner"("organizationId", "companyName");

CREATE INDEX "ClientLocation_organizationId_clientId_idx" ON "ClientLocation"("organizationId", "clientId");
CREATE INDEX "ClientLocation_organizationId_partnerId_idx" ON "ClientLocation"("organizationId", "partnerId");
CREATE INDEX "ClientLocation_organizationId_locationType_idx" ON "ClientLocation"("organizationId", "locationType");
CREATE INDEX "ClientLocation_organizationId_status_idx" ON "ClientLocation"("organizationId", "status");
CREATE INDEX "ClientLocation_organizationId_locationName_idx" ON "ClientLocation"("organizationId", "locationName");

CREATE INDEX "BookingJob_organizationId_partnerId_idx" ON "BookingJob"("organizationId", "partnerId");
CREATE INDEX "BookingJob_organizationId_locationId_idx" ON "BookingJob"("organizationId", "locationId");

ALTER TABLE "ClientPartner"
  ADD CONSTRAINT "ClientPartner_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ClientPartner_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ClientLocation"
  ADD CONSTRAINT "ClientLocation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ClientLocation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ClientLocation_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "ClientPartner"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "BookingJob"
  ADD CONSTRAINT "BookingJob_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "ClientPartner"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "BookingJob_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "ClientLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
