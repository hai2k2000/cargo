const { prisma } = require('../../lib/prisma');

async function listCaseParticipantsByBooking({ organizationId, bookingJobId }) {
  return prisma.caseParticipant.findMany({
    where: { organizationId, bookingJobId },
    orderBy: [
      { isPrimary: 'desc' },
      { role: 'asc' },
      { createdAt: 'asc' },
    ],
    select: {
      id: true,
      bookingJobId: true,
      participantType: true,
      role: true,
      status: true,
      isPrimary: true,
      assignedAt: true,
      startedAt: true,
      completedAt: true,
      notes: true,
      user: {
        select: { id: true, fullName: true, email: true, role: true, status: true },
      },
      inspector: {
        select: { id: true, fullName: true, country: true, city: true, status: true },
      },
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function createCaseParticipant({ organizationId, bookingJobId, payload }) {
  return prisma.caseParticipant.create({
    data: {
      organizationId,
      bookingJobId,
      userId: payload.userId || null,
      inspectorId: payload.inspectorId || null,
      participantType: payload.participantType,
      role: payload.role,
      status: payload.status || 'ASSIGNED',
      isPrimary: !!payload.isPrimary,
      assignedAt: payload.assignedAt || new Date(),
      startedAt: payload.startedAt || null,
      completedAt: payload.completedAt || null,
      notes: payload.notes || null,
    },
    select: {
      id: true,
      bookingJobId: true,
      participantType: true,
      role: true,
      status: true,
      isPrimary: true,
      assignedAt: true,
      startedAt: true,
      completedAt: true,
      notes: true,
    },
  });
}

async function updateCaseParticipant({ organizationId, participantId, payload }) {
  return prisma.caseParticipant.update({
    where: { id: participantId, organizationId },
    data: {
      role: payload.role !== undefined ? payload.role : undefined,
      status: payload.status !== undefined ? payload.status : undefined,
      isPrimary: payload.isPrimary !== undefined ? !!payload.isPrimary : undefined,
      notes: payload.notes !== undefined ? (payload.notes || null) : undefined,
      startedAt: payload.startedAt !== undefined ? (payload.startedAt || null) : undefined,
      completedAt: payload.completedAt !== undefined ? (payload.completedAt || null) : undefined,
    },
    select: {
      id: true,
      bookingJobId: true,
      participantType: true,
      role: true,
      status: true,
      isPrimary: true,
      assignedAt: true,
      startedAt: true,
      completedAt: true,
      notes: true,
    },
  });
}

module.exports = {
  listCaseParticipantsByBooking,
  createCaseParticipant,
  updateCaseParticipant,
};
