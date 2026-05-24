-- CreateEnum
CREATE TYPE "CostType" AS ENUM ('INSPECTION_FEE', 'TRANSPORT_FEE', 'PAYPAL_FEE', 'BANK_TRANSFER_FEE', 'OTHER_FEE', 'OT_FEE', 'HOTEL_FEE', 'MEAL_ALLOWANCE', 'EQUIPMENT_FEE');

-- CreateEnum
CREATE TYPE "CostCalculationMethod" AS ENUM ('MANUAL', 'FIXED_RULE', 'RATE_BASED', 'IMPORTED', 'DERIVED_FROM_PAYMENT_REQUEST');

-- CreateEnum
CREATE TYPE "CostSourceType" AS ENUM ('IMPORTED', 'MANUAL', 'SYSTEM_CALCULATED', 'PAYMENT_REQUEST');

-- CreateEnum
CREATE TYPE "ExternalSubmissionChannel" AS ENUM ('MONDAY_FORM', 'INTERNAL_FORM', 'MANUAL_ADMIN_ENTRY', 'IMPORT');

-- CreateEnum
CREATE TYPE "PaymentRequestStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'PENDING_COORDINATOR_REVIEW', 'PENDING_FINANCE_REVIEW', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentLineType" AS ENUM ('INSPECTION_FEE', 'TRANSPORTATION', 'PAYPAL_FEE', 'BANK_TRANSFER_FEE', 'OTHER_FEE', 'OT_SURCHARGE', 'HOTEL', 'MEAL', 'EQUIPMENT');

-- CreateEnum
CREATE TYPE "PaymentAttachmentType" AS ENUM ('INVOICE_FILE', 'RECEIPT', 'SUPPORTING_DOC', 'SCREENSHOT', 'PAYMENT_PROOF');

-- CreateEnum
CREATE TYPE "ApprovalStepType" AS ENUM ('SUBMISSION', 'COORDINATOR_REVIEW', 'FINANCE_REVIEW', 'MANAGER_REVIEW', 'PAYMENT_CONFIRMATION');

-- CreateEnum
CREATE TYPE "ApprovalActionType" AS ENUM ('SUBMIT', 'APPROVE', 'REJECT', 'REQUEST_CHANGES', 'MARK_PAID', 'CANCEL');

-- CreateTable
CREATE TABLE "CostRecord" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "bookingJobId" TEXT NOT NULL,
    "assignmentId" TEXT,
    "paymentRequestId" TEXT,
    "costType" "CostType" NOT NULL,
    "currency" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "exchangeRate" DECIMAL(18,6),
    "amountUsd" DECIMAL(18,2),
    "amountRmb" DECIMAL(18,2),
    "calculationMethod" "CostCalculationMethod" NOT NULL,
    "sourceType" "CostSourceType" NOT NULL,
    "remarks" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CostRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingCostSummary" (
    "bookingJobId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "baseCostUsd" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "feeCostUsd" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "transportCostUsd" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "otherCostUsd" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "otCostUsd" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalCostUsd" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalCostRmb" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalClaimUsd" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingCostSummary_pkey" PRIMARY KEY ("bookingJobId")
);

-- CreateTable
CREATE TABLE "PaymentRequest" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "bookingJobId" TEXT NOT NULL,
    "inspectorId" TEXT NOT NULL,
    "assignmentId" TEXT,
    "requestNo" TEXT NOT NULL,
    "submittedByUserId" TEXT,
    "sourceChannel" "ExternalSubmissionChannel" NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "currencyClaim" TEXT NOT NULL,
    "requestStatus" "PaymentRequestStatus" NOT NULL,
    "totalRequestedAmount" DECIMAL(18,2) NOT NULL,
    "totalApprovedAmount" DECIMAL(18,2),
    "invoiceDate" TIMESTAMP(3),
    "invoiceNumber" TEXT,
    "paypalFeePercent" DECIMAL(8,4),
    "bankTransferFeePercent" DECIMAL(8,4),
    "remarks" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentRequestLine" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "paymentRequestId" TEXT NOT NULL,
    "lineType" "PaymentLineType" NOT NULL,
    "description" TEXT NOT NULL,
    "workDate" TIMESTAMP(3),
    "quantity" DECIMAL(18,2),
    "unit" TEXT,
    "unitPrice" DECIMAL(18,2),
    "currency" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "exchangeRate" DECIMAL(18,6),
    "amountUsd" DECIMAL(18,2),
    "amountRmb" DECIMAL(18,2),
    "remarks" TEXT,
    "sortOrder" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentRequestLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentInvoice" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "paymentRequestId" TEXT NOT NULL,
    "invoiceNumber" TEXT,
    "invoiceDate" TIMESTAMP(3),
    "invoiceName" TEXT,
    "invoiceAddress" TEXT,
    "invoiceIdNumber" TEXT,
    "billToName" TEXT,
    "billToAddress" TEXT,
    "currency" TEXT,
    "subtotalAmount" DECIMAL(18,2),
    "totalAmount" DECIMAL(18,2),
    "invoicePayloadJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentAttachment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "paymentRequestId" TEXT NOT NULL,
    "attachmentType" "PaymentAttachmentType" NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "mimeType" TEXT,
    "fileSize" BIGINT,
    "uploadedByUserId" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentApprovalStep" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "paymentRequestId" TEXT NOT NULL,
    "stepType" "ApprovalStepType" NOT NULL,
    "action" "ApprovalActionType" NOT NULL,
    "actorUserId" TEXT,
    "comment" TEXT,
    "fromStatus" "PaymentRequestStatus",
    "toStatus" "PaymentRequestStatus",
    "actedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentApprovalStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentDisbursement" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "paymentRequestId" TEXT NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "paidAmount" DECIMAL(18,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "transactionReference" TEXT,
    "paidByUserId" TEXT,
    "paymentProofAttachmentId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentDisbursement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CostRecord_organizationId_bookingJobId_idx" ON "CostRecord"("organizationId", "bookingJobId");

-- CreateIndex
CREATE INDEX "CostRecord_organizationId_assignmentId_idx" ON "CostRecord"("organizationId", "assignmentId");

-- CreateIndex
CREATE INDEX "CostRecord_organizationId_paymentRequestId_idx" ON "CostRecord"("organizationId", "paymentRequestId");

-- CreateIndex
CREATE INDEX "CostRecord_organizationId_costType_idx" ON "CostRecord"("organizationId", "costType");

-- CreateIndex
CREATE INDEX "CostRecord_organizationId_sourceType_idx" ON "CostRecord"("organizationId", "sourceType");

-- CreateIndex
CREATE INDEX "CostRecord_organizationId_createdAt_idx" ON "CostRecord"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "BookingCostSummary_organizationId_idx" ON "BookingCostSummary"("organizationId");

-- CreateIndex
CREATE INDEX "PaymentRequest_organizationId_bookingJobId_idx" ON "PaymentRequest"("organizationId", "bookingJobId");

-- CreateIndex
CREATE INDEX "PaymentRequest_organizationId_inspectorId_idx" ON "PaymentRequest"("organizationId", "inspectorId");

-- CreateIndex
CREATE INDEX "PaymentRequest_organizationId_assignmentId_idx" ON "PaymentRequest"("organizationId", "assignmentId");

-- CreateIndex
CREATE INDEX "PaymentRequest_organizationId_requestStatus_idx" ON "PaymentRequest"("organizationId", "requestStatus");

-- CreateIndex
CREATE INDEX "PaymentRequest_organizationId_invoiceNumber_idx" ON "PaymentRequest"("organizationId", "invoiceNumber");

-- CreateIndex
CREATE INDEX "PaymentRequest_organizationId_submittedAt_idx" ON "PaymentRequest"("organizationId", "submittedAt");

-- CreateIndex
CREATE INDEX "PaymentRequest_organizationId_approvedAt_idx" ON "PaymentRequest"("organizationId", "approvedAt");

-- CreateIndex
CREATE INDEX "PaymentRequest_organizationId_paidAt_idx" ON "PaymentRequest"("organizationId", "paidAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRequest_organizationId_requestNo_key" ON "PaymentRequest"("organizationId", "requestNo");

-- CreateIndex
CREATE INDEX "PaymentRequestLine_organizationId_paymentRequestId_idx" ON "PaymentRequestLine"("organizationId", "paymentRequestId");

-- CreateIndex
CREATE INDEX "PaymentRequestLine_organizationId_lineType_idx" ON "PaymentRequestLine"("organizationId", "lineType");

-- CreateIndex
CREATE INDEX "PaymentRequestLine_organizationId_workDate_idx" ON "PaymentRequestLine"("organizationId", "workDate");

-- CreateIndex
CREATE INDEX "PaymentInvoice_organizationId_paymentRequestId_idx" ON "PaymentInvoice"("organizationId", "paymentRequestId");

-- CreateIndex
CREATE INDEX "PaymentInvoice_organizationId_invoiceNumber_idx" ON "PaymentInvoice"("organizationId", "invoiceNumber");

-- CreateIndex
CREATE INDEX "PaymentAttachment_organizationId_paymentRequestId_idx" ON "PaymentAttachment"("organizationId", "paymentRequestId");

-- CreateIndex
CREATE INDEX "PaymentAttachment_organizationId_attachmentType_idx" ON "PaymentAttachment"("organizationId", "attachmentType");

-- CreateIndex
CREATE INDEX "PaymentApprovalStep_organizationId_paymentRequestId_actedAt_idx" ON "PaymentApprovalStep"("organizationId", "paymentRequestId", "actedAt");

-- CreateIndex
CREATE INDEX "PaymentApprovalStep_organizationId_actorUserId_idx" ON "PaymentApprovalStep"("organizationId", "actorUserId");

-- CreateIndex
CREATE INDEX "PaymentApprovalStep_organizationId_stepType_idx" ON "PaymentApprovalStep"("organizationId", "stepType");

-- CreateIndex
CREATE INDEX "PaymentApprovalStep_organizationId_action_idx" ON "PaymentApprovalStep"("organizationId", "action");

-- CreateIndex
CREATE INDEX "PaymentDisbursement_organizationId_paymentRequestId_idx" ON "PaymentDisbursement"("organizationId", "paymentRequestId");

-- CreateIndex
CREATE INDEX "PaymentDisbursement_organizationId_paidAt_idx" ON "PaymentDisbursement"("organizationId", "paidAt");

-- CreateIndex
CREATE INDEX "PaymentDisbursement_organizationId_transactionReference_idx" ON "PaymentDisbursement"("organizationId", "transactionReference");

-- AddForeignKey
ALTER TABLE "CostRecord" ADD CONSTRAINT "CostRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostRecord" ADD CONSTRAINT "CostRecord_bookingJobId_fkey" FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostRecord" ADD CONSTRAINT "CostRecord_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "InspectionAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostRecord" ADD CONSTRAINT "CostRecord_paymentRequestId_fkey" FOREIGN KEY ("paymentRequestId") REFERENCES "PaymentRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostRecord" ADD CONSTRAINT "CostRecord_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingCostSummary" ADD CONSTRAINT "BookingCostSummary_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingCostSummary" ADD CONSTRAINT "BookingCostSummary_bookingJobId_fkey" FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_bookingJobId_fkey" FOREIGN KEY ("bookingJobId") REFERENCES "BookingJob"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_inspectorId_fkey" FOREIGN KEY ("inspectorId") REFERENCES "Inspector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "InspectionAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_submittedByUserId_fkey" FOREIGN KEY ("submittedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequestLine" ADD CONSTRAINT "PaymentRequestLine_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequestLine" ADD CONSTRAINT "PaymentRequestLine_paymentRequestId_fkey" FOREIGN KEY ("paymentRequestId") REFERENCES "PaymentRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentInvoice" ADD CONSTRAINT "PaymentInvoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentInvoice" ADD CONSTRAINT "PaymentInvoice_paymentRequestId_fkey" FOREIGN KEY ("paymentRequestId") REFERENCES "PaymentRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAttachment" ADD CONSTRAINT "PaymentAttachment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAttachment" ADD CONSTRAINT "PaymentAttachment_paymentRequestId_fkey" FOREIGN KEY ("paymentRequestId") REFERENCES "PaymentRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentAttachment" ADD CONSTRAINT "PaymentAttachment_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentApprovalStep" ADD CONSTRAINT "PaymentApprovalStep_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentApprovalStep" ADD CONSTRAINT "PaymentApprovalStep_paymentRequestId_fkey" FOREIGN KEY ("paymentRequestId") REFERENCES "PaymentRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentApprovalStep" ADD CONSTRAINT "PaymentApprovalStep_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentDisbursement" ADD CONSTRAINT "PaymentDisbursement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentDisbursement" ADD CONSTRAINT "PaymentDisbursement_paymentRequestId_fkey" FOREIGN KEY ("paymentRequestId") REFERENCES "PaymentRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentDisbursement" ADD CONSTRAINT "PaymentDisbursement_paidByUserId_fkey" FOREIGN KEY ("paidByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentDisbursement" ADD CONSTRAINT "PaymentDisbursement_paymentProofAttachmentId_fkey" FOREIGN KEY ("paymentProofAttachmentId") REFERENCES "PaymentAttachment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
