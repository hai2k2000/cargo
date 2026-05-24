const { prisma } = require('../../lib/prisma');

async function listCaseWorkItemsByBooking({ organizationId, bookingJobId }) {
  return prisma.caseWorkItem.findMany({
    where: { organizationId, bookingJobId },
    orderBy: [
      { status: 'asc' },
      { taskType: 'asc' },
      { createdAt: 'asc' },
    ],
    select: {
      id: true,
      taskType: true,
      taskLabel: true,
      status: true,
      quantity: true,
      unit: true,
      startedAt: true,
      completedAt: true,
      notes: true,
      caseParticipant: {
        select: {
          id: true,
          role: true,
          participantType: true,
          user: { select: { id: true, fullName: true } },
          inspector: { select: { id: true, fullName: true } },
        },
      },
      assignment: {
        select: {
          id: true,
          roleType: true,
          assignmentStatus: true,
          inspector: { select: { id: true, fullName: true } },
        },
      },
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function createCaseWorkItem({ organizationId, bookingJobId, payload }) {
  return prisma.caseWorkItem.create({
    data: {
      organizationId,
      bookingJobId,
      caseParticipantId: payload.caseParticipantId || null,
      assignmentId: payload.assignmentId || null,
      taskType: payload.taskType,
      taskLabel: payload.taskLabel,
      status: payload.status || 'PENDING',
      quantity: payload.quantity ? Number(payload.quantity) : null,
      unit: payload.unit || null,
      startedAt: payload.startedAt || null,
      completedAt: payload.completedAt || null,
      notes: payload.notes || null,
    },
    select: {
      id: true,
      taskType: true,
      taskLabel: true,
      status: true,
      quantity: true,
      unit: true,
      startedAt: true,
      completedAt: true,
      notes: true,
    },
  });
}

async function updateCaseWorkItem({ organizationId, workItemId, payload }) {
  return prisma.caseWorkItem.update({
    where: { id: workItemId, organizationId },
    data: {
      taskType: payload.taskType !== undefined ? payload.taskType : undefined,
      taskLabel: payload.taskLabel !== undefined ? payload.taskLabel : undefined,
      status: payload.status !== undefined ? payload.status : undefined,
      quantity: payload.quantity !== undefined ? (payload.quantity ? Number(payload.quantity) : null) : undefined,
      unit: payload.unit !== undefined ? (payload.unit || null) : undefined,
      startedAt: payload.startedAt !== undefined ? (payload.startedAt || null) : undefined,
      completedAt: payload.completedAt !== undefined ? (payload.completedAt || null) : undefined,
      notes: payload.notes !== undefined ? (payload.notes || null) : undefined,
      caseParticipantId: payload.caseParticipantId !== undefined ? (payload.caseParticipantId || null) : undefined,
    },
    select: {
      id: true,
      taskType: true,
      taskLabel: true,
      status: true,
      quantity: true,
      unit: true,
      startedAt: true,
      completedAt: true,
      notes: true,
    },
  });
}

module.exports = {
  listCaseWorkItemsByBooking,
  createCaseWorkItem,
  updateCaseWorkItem,
};
