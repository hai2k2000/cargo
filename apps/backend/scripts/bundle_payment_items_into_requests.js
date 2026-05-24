const { PrismaClient } = require('@prisma/client');
const { randomUUID } = require('crypto');

const prisma = new PrismaClient();

function makeRequestNo(seq) {
  const date = new Date();
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `PR-AUTO-${y}${m}${d}-${String(seq).padStart(4, '0')}`;
}

async function nextRequestNo(organizationId) {
  const count = await prisma.paymentRequest.count({ where: { organizationId } });
  return makeRequestNo(count + 1);
}

async function main() {
  const organizationId = process.env.DEFAULT_ORGANIZATION_ID;
  if (!organizationId) throw new Error('DEFAULT_ORGANIZATION_ID is required');

  const draftItems = await prisma.paymentItem.findMany({
    where: { organizationId, paymentRequestId: null, status: 'DRAFT' },
    orderBy: [{ bookingJobId: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      bookingJobId: true,
      assignmentId: true,
      payeeUserId: true,
      payeeInspectorId: true,
      role: true,
      amount: true,
      currency: true,
    },
  });

  const groups = new Map();
  for (const item of draftItems) {
    const payeeType = item.payeeUserId ? 'USER' : item.payeeInspectorId ? 'INSPECTOR' : null;
    if (!payeeType) continue;
    const payeeId = item.payeeUserId || item.payeeInspectorId;
    const key = [item.bookingJobId, payeeType, payeeId, item.currency || 'USD'].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...item, payeeType, payeeId });
  }

  let createdRequests = 0;
  let attachedItems = 0;

  for (const items of groups.values()) {
    const first = items[0];
    const totalRequestedAmount = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const requestNo = await nextRequestNo(organizationId);

    const paymentRequest = await prisma.paymentRequest.create({
      data: {
        id: randomUUID(),
        organizationId,
        bookingJobId: first.bookingJobId,
        inspectorId: first.payeeType === 'INSPECTOR' ? first.payeeInspectorId : null,
        payeeUserId: first.payeeType === 'USER' ? first.payeeUserId : null,
        payeeType: first.payeeType,
        assignmentId: first.assignmentId || null,
        requestNo,
        sourceChannel: 'MANUAL_ADMIN_ENTRY',
        paymentMethod: 'BANK_TRANSFER',
        currencyClaim: first.currency || 'USD',
        requestStatus: 'DRAFT',
        totalRequestedAmount,
        remarks: 'Auto-bundled from payment items',
      },
      select: { id: true },
    });

    for (const item of items) {
      await prisma.paymentItem.update({
        where: { id: item.id },
        data: {
          paymentRequestId: paymentRequest.id,
          status: 'PENDING_APPROVAL',
        },
      });
      attachedItems += 1;
    }

    createdRequests += 1;
  }

  console.log(JSON.stringify({ ok: true, draftItems: draftItems.length, createdRequests, attachedItems }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
