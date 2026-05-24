const { PrismaClient } = require('@prisma/client');
const { randomUUID } = require('crypto');

const prisma = new PrismaClient();

const templates = {
  INTAKE: [
    ['RECEIVE_REQUEST', 'Receive request from email', 'COMPLETED'],
    ['CREATE_BOOKING', 'Create booking in system', 'PENDING'],
  ],
  WAITING_INFO: [
    ['COLLECT_SUPPLIER_INFO', 'Collect supplier information', 'IN_PROGRESS'],
    ['ASSIGN_INSPECTOR', 'Prepare inspection assignment', 'PENDING'],
  ],
  INSPECTION_ACTIVE: [
    ['ASSIGN_INSPECTOR', 'Assign lead inspector', 'COMPLETED'],
    ['ONSITE_INSPECTION', 'Perform onsite inspection', 'IN_PROGRESS'],
  ],
  EVIDENCE_PROCESSING: [
    ['PHOTO_REVIEW', 'Review incoming photos', 'IN_PROGRESS'],
    ['CLOUD_UPLOAD', 'Upload evidence to cloud', 'IN_PROGRESS'],
    ['VERIFYCARGO_UPLOAD', 'Upload evidence to VerifyCargo', 'PENDING'],
  ],
  FINAL_REVIEW: [
    ['FINAL_FORM_COMPLETION', 'Complete final review form', 'IN_PROGRESS'],
  ],
  COMPLETED: [
    ['FINAL_FORM_COMPLETION', 'Complete final review form', 'COMPLETED'],
    ['VERIFYCARGO_UPLOAD', 'Upload evidence to VerifyCargo', 'COMPLETED'],
  ],
};

async function main() {
  const organizationId = process.env.DEFAULT_ORGANIZATION_ID;
  if (!organizationId) throw new Error('DEFAULT_ORGANIZATION_ID is required');

  const bookings = await prisma.bookingJob.findMany({
    where: { organizationId },
    select: { id: true, caseStage: true },
  });

  let created = 0;

  for (const booking of bookings) {
    const participants = await prisma.caseParticipant.findMany({
      where: { organizationId, bookingJobId: booking.id },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
      select: { id: true, role: true },
    });
    const primary = participants[0] || null;
    const items = templates[booking.caseStage] || [];

    for (const [taskType, taskLabel, status] of items) {
      const existing = await prisma.caseWorkItem.findFirst({
        where: { organizationId, bookingJobId: booking.id, taskType },
        select: { id: true },
      });
      if (existing) continue;

      await prisma.caseWorkItem.create({
        data: {
          id: randomUUID(),
          organizationId,
          bookingJobId: booking.id,
          caseParticipantId: primary?.id || null,
          taskType,
          taskLabel,
          status,
          quantity: 1,
          unit: 'task',
          startedAt: status === 'PENDING' ? null : new Date(),
          completedAt: status === 'COMPLETED' ? new Date() : null,
          notes: 'Auto-seeded work item for Phase 3',
        },
      });
      created += 1;
    }
  }

  console.log(JSON.stringify({ ok: true, bookings: bookings.length, created }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
