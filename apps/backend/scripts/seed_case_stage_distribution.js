const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const stagePlan = [
  {
    stage: 'INTAKE',
    substatus: 'NEW_REQUEST',
    evidenceStatus: 'NOT_STARTED',
    cloudUploadStatus: 'NOT_STARTED',
    verifycargoStatus: 'NOT_STARTED',
    finalizationStatus: 'NOT_STARTED',
    nextAction: 'Create booking and confirm intake details',
    chatApp: 'ZALO',
  },
  {
    stage: 'WAITING_INFO',
    substatus: 'PENDING_SUPPLIER_INFO',
    evidenceStatus: 'NOT_STARTED',
    cloudUploadStatus: 'NOT_STARTED',
    verifycargoStatus: 'NOT_STARTED',
    finalizationStatus: 'NOT_STARTED',
    nextAction: 'Follow up supplier info and schedule inspection',
    chatApp: 'WECHAT',
  },
  {
    stage: 'INSPECTION_ACTIVE',
    substatus: 'INSPECTION_SCHEDULED',
    evidenceStatus: 'INCOMING',
    cloudUploadStatus: 'NOT_STARTED',
    verifycargoStatus: 'NOT_STARTED',
    finalizationStatus: 'IN_PROGRESS',
    nextAction: 'Collect photos from inspector group',
    chatApp: 'WHATSAPP',
  },
  {
    stage: 'EVIDENCE_PROCESSING',
    substatus: 'PHOTOS_INCOMING',
    evidenceStatus: 'REVIEWING',
    cloudUploadStatus: 'IN_PROGRESS',
    verifycargoStatus: 'IN_PROGRESS',
    finalizationStatus: 'IN_PROGRESS',
    nextAction: 'Upload evidence to cloud and VerifyCargo',
    chatApp: 'ZALO',
  },
  {
    stage: 'FINAL_REVIEW',
    substatus: 'FINAL_FORM_PENDING',
    evidenceStatus: 'READY',
    cloudUploadStatus: 'COMPLETED',
    verifycargoStatus: 'COMPLETED',
    finalizationStatus: 'READY',
    nextAction: 'Complete final review and close case',
    chatApp: 'WECHAT',
  },
  {
    stage: 'COMPLETED',
    substatus: 'DONE',
    evidenceStatus: 'READY',
    cloudUploadStatus: 'COMPLETED',
    verifycargoStatus: 'COMPLETED',
    finalizationStatus: 'COMPLETED',
    nextAction: 'Completed',
    chatApp: 'WHATSAPP',
  },
];

async function main() {
  const org = process.env.DEFAULT_ORGANIZATION_ID;
  if (!org) throw new Error('DEFAULT_ORGANIZATION_ID is required');

  const [bookings, users, inspectors] = await Promise.all([
    prisma.bookingJob.findMany({
      where: { organizationId: org },
      orderBy: [{ createdAt: 'asc' }],
      take: 12,
      select: { id: true, bookingNumber: true, country: true },
    }),
    prisma.user.findMany({
      where: { organizationId: org, status: 'ACTIVE' },
      orderBy: [{ createdAt: 'asc' }],
      select: { id: true, fullName: true },
    }),
    prisma.inspector.findMany({
      where: { organizationId: org, status: 'ACTIVE' },
      orderBy: [{ createdAt: 'asc' }],
      select: { id: true, fullName: true },
    }),
  ]);

  if (!bookings.length) throw new Error('No bookings found');
  if (!users.length) throw new Error('No active users found');
  if (!inspectors.length) throw new Error('No active inspectors found');

  let updated = 0;

  for (let i = 0; i < bookings.length; i += 1) {
    const booking = bookings[i];
    const plan = stagePlan[i % stagePlan.length];
    const owner = users[i % users.length];
    const altOwner = users[(i + 1) % users.length];
    const inspector = inspectors[i % inspectors.length];

    await prisma.bookingJob.update({
      where: { id: booking.id },
      data: {
        supplierName: `Supplier ${String(i + 1).padStart(2, '0')}`,
        leadInspectorId: inspector.id,
        raPtOwnerUserId: owner.id,
        currentOwnerUserId: altOwner.id,
        caseStage: plan.stage,
        caseSubstatus: plan.substatus,
        evidenceStatus: plan.evidenceStatus,
        cloudUploadStatus: plan.cloudUploadStatus,
        verifycargoStatus: plan.verifycargoStatus,
        finalizationStatus: plan.finalizationStatus,
        chatApp: plan.chatApp,
        chatGroupRef: `${plan.chatApp.toLowerCase()}-group-${String(i + 1).padStart(3, '0')}`,
        nextAction: `${plan.nextAction} · ${booking.bookingNumber}`,
        inspectionDateLast: ['INSPECTION_ACTIVE', 'EVIDENCE_PROCESSING', 'FINAL_REVIEW', 'COMPLETED'].includes(plan.stage)
          ? new Date(Date.now() - i * 86400000)
          : null,
        bookingStatus: plan.stage === 'COMPLETED' ? 'CLOSED' : plan.stage === 'INSPECTION_ACTIVE' ? 'IN_INSPECTION' : 'PENDING_APPROVAL',
        isBlocked: plan.stage === 'WAITING_INFO',
        blockedReason: plan.stage === 'WAITING_INFO' ? 'Waiting supplier info' : null,
        doneAt: plan.stage === 'COMPLETED' ? new Date(Date.now() - i * 86400000) : null,
      },
    });
    updated += 1;
  }

  console.log(JSON.stringify({ ok: true, updated, bookings: bookings.length, stagesSeeded: stagePlan.length }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
