const { PrismaClient } = require('@prisma/client');
const { randomUUID } = require('crypto');

const prisma = new PrismaClient();

function mapFee(taskType, role) {
  if (taskType === 'ONSITE_INSPECTION') return { feeType: 'INSPECTION_FEE', unitRate: 25 };
  if (taskType === 'PHOTO_REVIEW') return { feeType: 'PHOTO_REVIEW_FEE', unitRate: 8 };
  if (taskType === 'CLOUD_UPLOAD' || taskType === 'VERIFYCARGO_UPLOAD') return { feeType: 'UPLOAD_FEE', unitRate: 5 };
  if (role === 'COORDINATOR') return { feeType: 'COORDINATION_FEE', unitRate: 10 };
  return { feeType: 'OTHER', unitRate: 6 };
}

async function main() {
  const organizationId = process.env.DEFAULT_ORGANIZATION_ID;
  if (!organizationId) throw new Error('DEFAULT_ORGANIZATION_ID is required');

  const workItems = await prisma.caseWorkItem.findMany({
    where: { organizationId },
    select: {
      id: true,
      bookingJobId: true,
      taskType: true,
      taskLabel: true,
      quantity: true,
      unit: true,
      caseParticipant: {
        select: {
          id: true,
          role: true,
          userId: true,
          inspectorId: true,
        },
      },
    },
  });

  let created = 0;

  for (const item of workItems) {
    const existing = await prisma.paymentItem.findFirst({
      where: { organizationId, caseWorkItemId: item.id },
      select: { id: true },
    });
    if (existing) continue;

    const role = item.caseParticipant?.role || 'REVIEWER';
    const { feeType, unitRate } = mapFee(item.taskType, role);
    const quantity = Number(item.quantity || 1);
    const amount = quantity * unitRate;

    await prisma.paymentItem.create({
      data: {
        id: randomUUID(),
        organizationId,
        bookingJobId: item.bookingJobId,
        caseParticipantId: item.caseParticipant?.id || null,
        caseWorkItemId: item.id,
        payeeUserId: item.caseParticipant?.userId || null,
        payeeInspectorId: item.caseParticipant?.inspectorId || null,
        role,
        feeType,
        description: item.taskLabel,
        quantity,
        unit: item.unit || 'task',
        unitRate,
        currency: 'USD',
        amount,
        status: 'DRAFT',
        notes: 'Auto-generated from case work item',
      },
    });
    created += 1;
  }

  console.log(JSON.stringify({ ok: true, workItems: workItems.length, created }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
