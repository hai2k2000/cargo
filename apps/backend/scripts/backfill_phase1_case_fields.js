const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function mapCaseStage(job) {
  if (job.doneAt || job.bookingStatus === 'CLOSED' || job.finalizationStatus === 'COMPLETED') return 'COMPLETED';

  const finalReviewish = ['PENDING_COORDINATOR_REVIEW', 'PENDING_FINANCE_REVIEW', 'APPROVED', 'PAID'].includes(job.approvalStatus)
    || ['FINALIZED', 'READY', 'REVIEWING'].includes(job.costStatus)
    || ['READY', 'COMPLETED'].includes(job.finalizationStatus);
  if (finalReviewish) return 'FINAL_REVIEW';

  const evidenceish = ['READY', 'REVIEWING', 'INCOMING'].includes(job.evidenceStatus)
    || ['IN_PROGRESS', 'COMPLETED'].includes(job.verifycargoStatus)
    || ['IN_PROGRESS', 'COMPLETED'].includes(job.cloudUploadStatus);
  if (evidenceish) return 'EVIDENCE_PROCESSING';

  const inspectionish = ['ASSIGNED', 'IN_PROGRESS', 'COMPLETED'].includes(job.assignmentStatus)
    || job.bookingStatus === 'IN_INSPECTION'
    || !!job.leadInspectorId
    || !!job.inspectionDateLast;
  if (inspectionish) return 'INSPECTION_ACTIVE';

  const waitingInfo = !!job.bookingNumber || !!job.coordinatorUserId || !!job.referenceNo || job.bookingStatus === 'READY_FOR_ASSIGNMENT';
  if (waitingInfo) return 'WAITING_INFO';

  return 'INTAKE';
}

function mapCaseSubstatus(job) {
  if (job.doneAt || job.bookingStatus === 'CLOSED' || job.finalizationStatus === 'COMPLETED') return 'DONE';
  if (['IN_PROGRESS', 'COMPLETED'].includes(job.verifycargoStatus)) return 'VERIFYCARGO_UPLOADED';
  if (['IN_PROGRESS', 'COMPLETED'].includes(job.cloudUploadStatus)) return 'CLOUD_UPLOADED';
  if (['READY', 'REVIEWING', 'INCOMING'].includes(job.evidenceStatus)) return 'PHOTOS_INCOMING';
  if (job.leadInspectorId || ['ASSIGNED', 'IN_PROGRESS', 'COMPLETED'].includes(job.assignmentStatus) || job.inspectionDateLast) return 'INSPECTION_SCHEDULED';
  if (job.bookingStatus !== 'NEW' || job.bookingNumber) return 'BOOKING_CREATED';
  return 'NEW_REQUEST';
}

function mapEvidenceStatus(job) {
  if (job.evidenceStatus && job.evidenceStatus !== 'NOT_STARTED') return job.evidenceStatus;
  if (['IN_PROGRESS', 'COMPLETED'].includes(job.verifycargoStatus)) return 'READY';
  if (['IN_PROGRESS', 'COMPLETED'].includes(job.cloudUploadStatus)) return 'REVIEWING';
  if (['ASSIGNED', 'IN_PROGRESS', 'COMPLETED'].includes(job.assignmentStatus) || job.bookingStatus === 'IN_INSPECTION' || !!job.leadInspectorId) return 'INCOMING';
  return 'NOT_STARTED';
}

function mapFinalizationStatus(job) {
  if (job.finalizationStatus && job.finalizationStatus !== 'NOT_STARTED') return job.finalizationStatus;
  if (job.doneAt || job.bookingStatus === 'CLOSED') return 'COMPLETED';
  if (['PENDING_COORDINATOR_REVIEW', 'PENDING_FINANCE_REVIEW', 'APPROVED', 'PAID'].includes(job.approvalStatus) || job.costStatus === 'FINALIZED') return 'READY';
  if (['IN_PROGRESS', 'COMPLETED'].includes(job.verifycargoStatus) || ['READY', 'REVIEWING'].includes(job.evidenceStatus)) return 'IN_PROGRESS';
  return 'NOT_STARTED';
}

function mapBlocked(job, openAlertsCount) {
  if (typeof job.isBlocked === 'boolean' && job.isBlocked) return { isBlocked: true, blockedReason: job.blockedReason || null };
  if (openAlertsCount > 0) return { isBlocked: true, blockedReason: `Open alerts: ${openAlertsCount}` };
  if (!job.leadInspectorId && job.assignmentStatus === 'NOT_ASSIGNED' && job.bookingStatus !== 'NEW') return { isBlocked: true, blockedReason: 'Inspector not assigned' };
  return { isBlocked: false, blockedReason: null };
}

async function main() {
  const jobs = await prisma.bookingJob.findMany({
    select: {
      id: true,
      bookingNumber: true,
      referenceNo: true,
      bookingStatus: true,
      assignmentStatus: true,
      approvalStatus: true,
      costStatus: true,
      coordinatorUserId: true,
      leadInspectorId: true,
      inspectionDateLast: true,
      evidenceStatus: true,
      cloudUploadStatus: true,
      verifycargoStatus: true,
      finalizationStatus: true,
      isBlocked: true,
      blockedReason: true,
      doneAt: true,
      alerts: {
        where: { status: 'OPEN' },
        select: { id: true },
      },
    },
  });

  let updated = 0;

  for (const job of jobs) {
    const openAlertsCount = job.alerts.length;
    const evidenceStatus = mapEvidenceStatus(job);
    const finalizationStatus = mapFinalizationStatus({ ...job, evidenceStatus });
    const caseSubstatus = mapCaseSubstatus({ ...job, evidenceStatus, finalizationStatus });
    const caseStage = mapCaseStage({ ...job, evidenceStatus, finalizationStatus, caseSubstatus });
    const blocked = mapBlocked(job, openAlertsCount);

    await prisma.bookingJob.update({
      where: { id: job.id },
      data: {
        evidenceStatus,
        finalizationStatus,
        caseSubstatus,
        caseStage,
        isBlocked: blocked.isBlocked,
        blockedReason: blocked.blockedReason,
      },
    });
    updated += 1;
  }

  console.log(JSON.stringify({ ok: true, updated }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
