const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const plans = [
  ['BK-SAMPLE-INTAKE', 'INTAKE', 'NEW_REQUEST', 'NOT_STARTED', 'NOT_STARTED', 'NOT_STARTED', 'NOT_STARTED', 'Create booking and confirm intake details', 'ZALO', false],
  ['BK-SAMPLE-WAITING', 'WAITING_INFO', 'PENDING_SUPPLIER_INFO', 'NOT_STARTED', 'NOT_STARTED', 'NOT_STARTED', 'NOT_STARTED', 'Follow up supplier info and schedule inspection', 'WECHAT', true],
  ['BK-SAMPLE-INSPECT', 'INSPECTION_ACTIVE', 'INSPECTION_SCHEDULED', 'INCOMING', 'NOT_STARTED', 'NOT_STARTED', 'IN_PROGRESS', 'Collect photos from inspector group', 'WHATSAPP', false],
  ['BK-SAMPLE-EVIDENCE', 'EVIDENCE_PROCESSING', 'PHOTOS_INCOMING', 'REVIEWING', 'IN_PROGRESS', 'IN_PROGRESS', 'IN_PROGRESS', 'Upload evidence to cloud and VerifyCargo', 'ZALO', false],
  ['BK-SAMPLE-REVIEW', 'FINAL_REVIEW', 'FINAL_FORM_PENDING', 'READY', 'COMPLETED', 'COMPLETED', 'READY', 'Complete final review and close case', 'WECHAT', false],
  ['BK-SAMPLE-DONE', 'COMPLETED', 'DONE', 'READY', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'Completed', 'WHATSAPP', false],
];

async function main() {
  const org = process.env.DEFAULT_ORGANIZATION_ID;
  if (!org) throw new Error('DEFAULT_ORGANIZATION_ID is required');

  const [client, coordinator, inspector] = await Promise.all([
    prisma.client.findFirst({ where: { organizationId: org }, orderBy: { createdAt: 'asc' } }),
    prisma.user.findFirst({ where: { organizationId: org, status: 'ACTIVE' }, orderBy: { createdAt: 'asc' } }),
    prisma.inspector.findFirst({ where: { organizationId: org, status: 'ACTIVE' }, orderBy: { createdAt: 'asc' } }),
  ]);

  if (!client) throw new Error('No client found');
  if (!coordinator) throw new Error('No active user found');
  if (!inspector) throw new Error('No active inspector found');

  let created = 0;

  for (let i = 0; i < plans.length; i += 1) {
    const [bookingNumber, caseStage, caseSubstatus, evidenceStatus, cloudUploadStatus, verifycargoStatus, finalizationStatus, nextAction, chatApp, isBlocked] = plans[i];
    const exists = await prisma.bookingJob.findFirst({ where: { organizationId: org, bookingNumber }, select: { id: true } });
    if (exists) continue;

    await prisma.bookingJob.create({
      data: {
        organizationId: org,
        clientId: client.id,
        coordinatorUserId: coordinator.id,
        leadInspectorId: inspector.id,
        raPtOwnerUserId: coordinator.id,
        currentOwnerUserId: coordinator.id,
        bookingNumber,
        referenceNo: `REF-${String(i + 101)}`,
        sourceReference: `SRC-${String(i + 101)}`,
        supplierName: `Supplier Sample ${i + 1}`,
        country: i % 2 === 0 ? 'VN' : 'CN',
        city: i % 2 === 0 ? 'HCMC' : 'Shenzhen',
        bookingStatus: caseStage === 'COMPLETED' ? 'CLOSED' : caseStage === 'INSPECTION_ACTIVE' ? 'IN_INSPECTION' : 'PENDING_APPROVAL',
        matchingStatus: 'MATCHED',
        assignmentStatus: caseStage === 'INTAKE' || caseStage === 'WAITING_INFO' ? 'NOT_ASSIGNED' : 'ASSIGNED',
        approvalStatus: 'NOT_SUBMITTED',
        costStatus: caseStage === 'FINAL_REVIEW' || caseStage === 'COMPLETED' ? 'FINALIZED' : 'REVIEWING',
        riskLevel: isBlocked ? 'MEDIUM' : 'LOW',
        totalCostUsd: 100 + i * 10,
        totalCostRmb: 0,
        totalCostClaimUsd: 100 + i * 10,
        caseStage,
        caseSubstatus,
        chatApp,
        chatGroupRef: `${chatApp.toLowerCase()}-sample-${i + 1}`,
        evidenceStatus,
        cloudUploadStatus,
        verifycargoStatus,
        finalizationStatus,
        nextAction,
        lastCheckInAt: new Date(Date.now() - i * 3600_000),
        isBlocked,
        blockedReason: isBlocked ? 'Waiting supplier info' : null,
        inspectionDateLast: ['INSPECTION_ACTIVE', 'EVIDENCE_PROCESSING', 'FINAL_REVIEW', 'COMPLETED'].includes(caseStage) ? new Date(Date.now() + i * 86400_000) : null,
        doneAt: caseStage === 'COMPLETED' ? new Date() : null,
        remarks: 'Auto-generated sample case for operations board',
      },
    });
    created += 1;
  }

  console.log(JSON.stringify({ ok: true, created }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
