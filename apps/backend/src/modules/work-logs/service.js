const { prisma } = require('../../lib/prisma');

function selectWorkLogFields() {
  return {
    id: true,
    assignmentId: true,
    workDate: true,
    noOfDays: true,
    manDays: true,
    otHours: true,
    city: true,
    remarks: true,
    createdByUserId: true,
    createdAt: true,
  };
}

function mapPayloadToWorkLogData(payload) {
  return {
    ...(payload.workDate !== undefined ? { workDate: payload.workDate } : {}),
    ...(payload.noOfDays !== undefined ? { noOfDays: payload.noOfDays ?? null } : {}),
    ...(payload.manDays !== undefined ? { manDays: payload.manDays ?? null } : {}),
    ...(payload.otHours !== undefined ? { otHours: payload.otHours ?? null } : {}),
    ...(payload.city !== undefined ? { city: payload.city || null } : {}),
    ...(payload.locationText !== undefined ? { city: payload.locationText || null } : {}),
    ...(payload.remarks !== undefined ? { remarks: payload.remarks || null } : {}),
    ...(payload.note !== undefined ? { remarks: payload.note || null } : {}),
  };
}

async function listWorkLogsByAssignment({ organizationId, assignmentId }) {
  return prisma.assignmentWorkLog.findMany({
    where: { organizationId, assignmentId },
    orderBy: [{ workDate: 'desc' }, { createdAt: 'desc' }],
    select: selectWorkLogFields(),
  });
}

async function ensureAssignmentContext({ organizationId, assignmentId }) {
  const assignment = await prisma.inspectionAssignment.findFirst({
    where: { id: assignmentId, organizationId },
    select: { id: true, assignmentStatus: true },
  });

  if (!assignment) {
    const err = new Error('Assignment not found');
    err.code = 'ASSIGNMENT_NOT_FOUND';
    throw err;
  }

  return assignment;
}

async function recomputeAssignmentEffort(tx, assignmentId) {
  const aggregate = await tx.assignmentWorkLog.aggregate({
    where: { assignmentId },
    _sum: { manDays: true, otHours: true },
  });

  await tx.inspectionAssignment.update({
    where: { id: assignmentId },
    data: {
      manDays: aggregate._sum.manDays ?? null,
      otHours: aggregate._sum.otHours ?? null,
    },
  });
}

async function createWorkLog({ organizationId, payload }) {
  const assignment = await ensureAssignmentContext({ organizationId, assignmentId: payload.assignmentId });

  return prisma.$transaction(async (tx) => {
    const workLog = await tx.assignmentWorkLog.create({
      data: {
        organizationId,
        assignmentId: assignment.id,
        ...mapPayloadToWorkLogData(payload),
      },
      select: selectWorkLogFields(),
    });

    await recomputeAssignmentEffort(tx, assignment.id);

    return workLog;
  });
}

async function updateWorkLog({ organizationId, workLogId, payload }) {
  const existing = await prisma.assignmentWorkLog.findFirst({
    where: { id: workLogId, organizationId },
    select: { id: true, assignmentId: true },
  });

  if (!existing) {
    const err = new Error('Work log not found');
    err.code = 'WORK_LOG_NOT_FOUND';
    throw err;
  }

  return prisma.$transaction(async (tx) => {
    const workLog = await tx.assignmentWorkLog.update({
      where: { id: workLogId },
      data: mapPayloadToWorkLogData(payload),
      select: selectWorkLogFields(),
    });

    await recomputeAssignmentEffort(tx, existing.assignmentId);

    return workLog;
  });
}

module.exports = { listWorkLogsByAssignment, createWorkLog, updateWorkLog };
