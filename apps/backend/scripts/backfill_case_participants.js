const { PrismaClient } = require('@prisma/client');
const { randomUUID } = require('crypto');

const prisma = new PrismaClient();

async function ensureParticipant(data) {
  const existing = await prisma.caseParticipant.findFirst({
    where: {
      organizationId: data.organizationId,
      bookingJobId: data.bookingJobId,
      role: data.role,
      ...(data.userId ? { userId: data.userId } : {}),
      ...(data.inspectorId ? { inspectorId: data.inspectorId } : {}),
    },
    select: { id: true },
  });

  if (existing) return false;

  await prisma.caseParticipant.create({
    data: {
      id: randomUUID(),
      ...data,
      assignedAt: new Date(),
      status: 'ASSIGNED',
    },
  });
  return true;
}

async function main() {
  const organizationId = process.env.DEFAULT_ORGANIZATION_ID;
  if (!organizationId) throw new Error('DEFAULT_ORGANIZATION_ID is required');

  const bookings = await prisma.bookingJob.findMany({
    where: { organizationId },
    select: {
      id: true,
      organizationId: true,
      coordinatorUserId: true,
      raPtOwnerUserId: true,
      currentOwnerUserId: true,
      leadInspectorId: true,
    },
  });

  let created = 0;

  for (const booking of bookings) {
    if (booking.coordinatorUserId) {
      if (await ensureParticipant({ organizationId, bookingJobId: booking.id, userId: booking.coordinatorUserId, participantType: 'USER', role: 'COORDINATOR', isPrimary: true })) created += 1;
    }
    if (booking.raPtOwnerUserId) {
      if (await ensureParticipant({ organizationId, bookingJobId: booking.id, userId: booking.raPtOwnerUserId, participantType: 'USER', role: 'RA', isPrimary: true })) created += 1;
    }
    if (booking.currentOwnerUserId && booking.currentOwnerUserId !== booking.raPtOwnerUserId && booking.currentOwnerUserId !== booking.coordinatorUserId) {
      if (await ensureParticipant({ organizationId, bookingJobId: booking.id, userId: booking.currentOwnerUserId, participantType: 'USER', role: 'REVIEWER', isPrimary: false })) created += 1;
    }
    if (booking.leadInspectorId) {
      if (await ensureParticipant({ organizationId, bookingJobId: booking.id, inspectorId: booking.leadInspectorId, participantType: 'INSPECTOR', role: 'LEAD_INSPECTOR', isPrimary: true })) created += 1;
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
