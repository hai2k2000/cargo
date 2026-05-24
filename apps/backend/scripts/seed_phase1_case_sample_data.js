const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const bookings = await prisma.bookingJob.findMany({
    orderBy: [{ createdAt: 'asc' }],
    take: 20,
    select: {
      id: true,
      bookingNumber: true,
      country: true,
      coordinatorUserId: true,
      leadInspectorId: true,
      raPtOwnerUserId: true,
      currentOwnerUserId: true,
      supplierName: true,
      chatApp: true,
      chatGroupRef: true,
      evidenceStatus: true,
      cloudUploadStatus: true,
      verifycargoStatus: true,
      finalizationStatus: true,
      nextAction: true,
      caseStage: true,
      caseSubstatus: true,
      bookingStatus: true,
      assignmentStatus: true,
      approvalStatus: true,
      inspectionDateLast: true,
      updatedAt: true,
    },
  });

  const users = await prisma.user.findMany({
    where: { status: 'ACTIVE' },
    orderBy: [{ createdAt: 'asc' }],
    select: { id: true, fullName: true, role: true },
    take: 20,
  });

  const inspectors = await prisma.inspector.findMany({
    where: { status: 'ACTIVE' },
    orderBy: [{ createdAt: 'asc' }],
    select: { id: true, fullName: true, country: true },
    take: 20,
  });

  const coordinators = users.filter((u) => ['ADMIN', 'COORDINATOR', 'MANAGER'].includes(u.role));
  const raPtUsers = users.filter((u) => ['ADMIN', 'COORDINATOR', 'MANAGER', 'FINANCE'].includes(u.role));

  let updated = 0;

  for (let index = 0; index < bookings.length; index += 1) {
    const booking = bookings[index];
    const coordinator = coordinators[index % Math.max(coordinators.length, 1)] || null;
    const raPt = raPtUsers[(index + 1) % Math.max(raPtUsers.length, 1)] || coordinator || null;
    const inspector = inspectors[index % Math.max(inspectors.length, 1)] || null;
    const country = booking.country || inspector?.country || (index % 3 === 0 ? 'VN' : index % 3 === 1 ? 'CN' : 'TH');
    const chatApp = country === 'VN' ? 'ZALO' : country === 'CN' ? 'WECHAT' : 'WHATSAPP';

    const stageDefaults = {
      INTAKE: {
        evidenceStatus: 'NOT_STARTED',
        cloudUploadStatus: 'NOT_STARTED',
        verifycargoStatus: 'NOT_STARTED',
        finalizationStatus: 'NOT_STARTED',
        nextAction: 'Create booking and confirm supplier details',
      },
      WAITING_INFO: {
        evidenceStatus: 'NOT_STARTED',
        cloudUploadStatus: 'NOT_STARTED',
        verifycargoStatus: 'NOT_STARTED',
        finalizationStatus: 'NOT_STARTED',
        nextAction: 'Follow up supplier info and inspection schedule',
      },
      INSPECTION_ACTIVE: {
        evidenceStatus: 'INCOMING',
        cloudUploadStatus: 'NOT_STARTED',
        verifycargoStatus: 'NOT_STARTED',
        finalizationStatus: 'IN_PROGRESS',
        nextAction: 'Collect photos from inspector chat group',
      },
      EVIDENCE_PROCESSING: {
        evidenceStatus: 'REVIEWING',
        cloudUploadStatus: 'IN_PROGRESS',
        verifycargoStatus: 'IN_PROGRESS',
        finalizationStatus: 'IN_PROGRESS',
        nextAction: 'Upload evidence to cloud and VerifyCargo',
      },
      FINAL_REVIEW: {
        evidenceStatus: 'READY',
        cloudUploadStatus: 'COMPLETED',
        verifycargoStatus: 'COMPLETED',
        finalizationStatus: 'READY',
        nextAction: 'Complete final review and close case',
      },
      COMPLETED: {
        evidenceStatus: 'READY',
        cloudUploadStatus: 'COMPLETED',
        verifycargoStatus: 'COMPLETED',
        finalizationStatus: 'COMPLETED',
        nextAction: 'Completed',
      },
    };

    const defaults = stageDefaults[booking.caseStage] || stageDefaults.INTAKE;

    await prisma.bookingJob.update({
      where: { id: booking.id },
      data: {
        supplierName: booking.supplierName || `Supplier ${String(index + 1).padStart(2, '0')}`,
        country,
        coordinatorUserId: booking.coordinatorUserId || coordinator?.id || null,
        leadInspectorId: booking.leadInspectorId || inspector?.id || null,
        raPtOwnerUserId: booking.raPtOwnerUserId || raPt?.id || null,
        currentOwnerUserId: booking.currentOwnerUserId || (booking.caseStage === 'EVIDENCE_PROCESSING' || booking.caseStage === 'FINAL_REVIEW' ? (raPt?.id || coordinator?.id || null) : (coordinator?.id || null)),
        chatApp: booking.chatApp || chatApp,
        chatGroupRef: booking.chatGroupRef || `${chatApp.toLowerCase()}-group-${String(index + 1).padStart(3, '0')}`,
        evidenceStatus: booking.evidenceStatus === 'NOT_STARTED' ? defaults.evidenceStatus : booking.evidenceStatus,
        cloudUploadStatus: booking.cloudUploadStatus === 'NOT_STARTED' ? defaults.cloudUploadStatus : booking.cloudUploadStatus,
        verifycargoStatus: booking.verifycargoStatus === 'NOT_STARTED' ? defaults.verifycargoStatus : booking.verifycargoStatus,
        finalizationStatus: booking.finalizationStatus === 'NOT_STARTED' ? defaults.finalizationStatus : booking.finalizationStatus,
        nextAction: booking.nextAction || defaults.nextAction,
        inspectionDateLast: booking.inspectionDateLast || (booking.caseStage === 'INSPECTION_ACTIVE' || booking.caseStage === 'EVIDENCE_PROCESSING' || booking.caseStage === 'FINAL_REVIEW' || booking.caseStage === 'COMPLETED' ? new Date(Date.now() - (index * 86400000)) : null),
      },
    });
    updated += 1;
  }

  console.log(JSON.stringify({ ok: true, updated, bookings: bookings.length, users: users.length, inspectors: inspectors.length }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
