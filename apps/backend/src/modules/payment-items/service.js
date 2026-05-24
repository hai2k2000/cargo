const { prisma } = require('../../lib/prisma');

async function listPaymentItemsByBooking({ organizationId, bookingJobId }) {
  return prisma.paymentItem.findMany({
    where: { organizationId, bookingJobId },
    orderBy: [
      { status: 'asc' },
      { feeType: 'asc' },
      { createdAt: 'asc' },
    ],
    select: {
      id: true,
      role: true,
      feeType: true,
      description: true,
      quantity: true,
      unit: true,
      unitRate: true,
      currency: true,
      amount: true,
      status: true,
      notes: true,
      payeeUserId: true,
      payeeInspectorId: true,
      payeeUser: { select: { id: true, fullName: true, email: true } },
      payeeInspector: { select: { id: true, fullName: true } },
      caseWorkItem: { select: { id: true, taskType: true, taskLabel: true } },
      caseParticipant: {
        select: {
          id: true,
          role: true,
          user: { select: { id: true, fullName: true } },
          inspector: { select: { id: true, fullName: true } },
        },
      },
      paymentRequest: { select: { id: true, requestNo: true, requestStatus: true } },
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function updatePaymentItem({ organizationId, paymentItemId, payload }) {
  return prisma.paymentItem.update({
    where: { id: paymentItemId, organizationId },
    data: {
      payeeUserId: payload.payeeUserId !== undefined ? (payload.payeeUserId || null) : undefined,
      payeeInspectorId: payload.payeeInspectorId !== undefined ? (payload.payeeInspectorId || null) : undefined,
      role: payload.role !== undefined ? payload.role : undefined,
      notes: payload.notes !== undefined ? (payload.notes || null) : undefined,
    },
    select: {
      id: true,
      role: true,
      feeType: true,
      description: true,
      status: true,
      payeeUserId: true,
      payeeInspectorId: true,
      notes: true,
    },
  });
}

module.exports = {
  listPaymentItemsByBooking,
  updatePaymentItem,
};
