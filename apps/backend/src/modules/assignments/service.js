const { prisma } = require('../../lib/prisma');
const { ASSIGNMENT_ACTION_METADATA } = require('../../contracts/actions');

function assignmentDetailSelect() {
  return {
    id: true,
    bookingJobId: true,
    inspectorId: true,
    assignedByUserId: true,
    roleType: true,
    assignmentStatus: true,
    assignedDate: true,
    confirmedAt: true,
    startedAt: true,
    completedAt: true,
    noOfDays: true,
    manDays: true,
    otHours: true,
    remarks: true,
    inspector: {
      select: { id: true, fullName: true, inspectorType: true, country: true, city: true },
    },
    assignedByUser: {
      select: { id: true, fullName: true, email: true },
    },
    bookingJob: {
      select: {
        id: true,
        bookingNumber: true,
        referenceNo: true,
        bookingStatus: true,
        assignmentStatus: true,
        client: {
          select: { id: true, name: true, code: true },
        },
      },
    },
    containerLinks: {
      select: {
        bookingJobContainer: {
          select: { id: true, containerNumber: true },
        },
      },
    },
    createdAt: true,
    updatedAt: true,
  };
}

async function listAssignmentsByBooking({ organizationId, bookingJobId }) {
  const items = await prisma.inspectionAssignment.findMany({
    where: { organizationId, bookingJobId },
    orderBy: { createdAt: 'desc' },
    select: assignmentDetailSelect(),
  });

  return items.map((item) => {
    const nextAvailableActions = getAssignmentNextAvailableActions(item);
    const availableActions = nextAvailableActions.filter((action) => action.enabled);
    return {
      ...item,
      availableActions,
      availableActionKeys: availableActions.map((action) => action.action),
      hasEnabledActions: availableActions.length > 0,
    };
  });
}

const ASSIGNMENT_ACTION_RULES = {
  confirm: { from: ['ASSIGNED'], to: 'CONFIRMED' },
  start: { from: ['CONFIRMED'], to: 'IN_PROGRESS' },
  complete: { from: ['IN_PROGRESS'], to: 'COMPLETED' },
  cancel: { from: ['ASSIGNED', 'CONFIRMED', 'IN_PROGRESS'], to: 'CANCELLED' },
};

function getAssignmentNextAvailableActions(assignment) {
  return Object.entries(ASSIGNMENT_ACTION_RULES).map(([action, rule]) => {
    if (!rule.from.includes(assignment.assignmentStatus)) {
      return {
        action,
        enabled: false,
        reason: `Action ${action} is not allowed when assignmentStatus=${assignment.assignmentStatus}.`,
        ...ASSIGNMENT_ACTION_METADATA[action],
      };
    }

    return {
      action,
      enabled: true,
      nextStatus: rule.to,
      reason: null,
      ...ASSIGNMENT_ACTION_METADATA[action],
    };
  });
}

async function getAssignmentDetail({ organizationId, assignmentId }) {
  const assignment = await prisma.inspectionAssignment.findFirst({
    where: { id: assignmentId, organizationId },
    select: assignmentDetailSelect(),
  });

  if (!assignment) {
    const err = new Error('Assignment not found');
    err.code = 'ASSIGNMENT_NOT_FOUND';
    throw err;
  }

  const [latestActivity, activityRows, workLogAggregate] = await Promise.all([
    prisma.activityLog.findFirst({
      where: { organizationId, entityType: 'ASSIGNMENT', entityId: assignmentId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        action: true,
        actorUserId: true,
        metadataJson: true,
        createdAt: true,
        actorUser: {
          select: { id: true, fullName: true, email: true },
        },
      },
    }),
    prisma.activityLog.findMany({
      where: { organizationId, entityType: 'ASSIGNMENT', entityId: assignmentId },
      orderBy: { createdAt: 'desc' },
      select: { action: true, createdAt: true },
      take: 50,
    }),
    prisma.assignmentWorkLog.aggregate({
      where: { organizationId, assignmentId },
      _count: { id: true },
      _sum: { noOfDays: true, manDays: true, otHours: true },
      _max: { workDate: true },
      _min: { workDate: true },
    }),
  ]);

  const activitySummary = {
    total: activityRows.length,
    latestAt: activityRows[0]?.createdAt || null,
    actions: activityRows.reduce((acc, row) => {
      acc[row.action] = (acc[row.action] || 0) + 1;
      return acc;
    }, {}),
  };

  const workLogSummary = {
    total: workLogAggregate._count.id,
    dateRange: {
      from: workLogAggregate._min.workDate || null,
      to: workLogAggregate._max.workDate || null,
    },
    totals: {
      noOfDays: workLogAggregate._sum.noOfDays || null,
      manDays: workLogAggregate._sum.manDays || null,
      otHours: workLogAggregate._sum.otHours || null,
    },
  };

  return {
    ...assignment,
    latestActivity,
    activitySummary,
    workLogSummary,
    nextAvailableActions: getAssignmentNextAvailableActions(assignment),
  };
}

async function ensureBookingAndInspector({ organizationId, bookingJobId, inspectorId }) {
  const [booking, inspector] = await Promise.all([
    prisma.bookingJob.findFirst({ where: { id: bookingJobId, organizationId }, select: { id: true } }),
    prisma.inspector.findFirst({ where: { id: inspectorId, organizationId }, select: { id: true } }),
  ]);

  if (!booking) {
    const err = new Error('Booking job not found');
    err.code = 'BOOKING_JOB_NOT_FOUND';
    throw err;
  }

  if (!inspector) {
    const err = new Error('Inspector not found');
    err.code = 'INSPECTOR_NOT_FOUND';
    throw err;
  }
}

async function recomputeBookingAssignmentStatus(tx, organizationId, bookingJobId) {
  const [booking, assignments] = await Promise.all([
    tx.bookingJob.findUnique({ where: { id: bookingJobId }, select: { id: true, bookingStatus: true } }),
    tx.inspectionAssignment.findMany({
      where: { organizationId, bookingJobId },
      select: { assignmentStatus: true },
    }),
  ]);

  let assignmentStatus = 'NOT_ASSIGNED';
  if (assignments.length > 0) {
    const activeStatuses = assignments.map((a) => a.assignmentStatus);
    if (activeStatuses.includes('IN_PROGRESS')) {
      assignmentStatus = 'IN_PROGRESS';
    } else if (activeStatuses.every((s) => s === 'COMPLETED')) {
      assignmentStatus = 'COMPLETED';
    } else {
      assignmentStatus = 'ASSIGNED';
    }
  }

  const nextBookingStatus = booking ? nextBookingStatusFromAssignments(booking.bookingStatus, assignmentStatus) : undefined;

  await tx.bookingJob.update({
    where: { id: bookingJobId },
    data: {
      assignmentStatus,
      ...(nextBookingStatus ? { bookingStatus: nextBookingStatus } : {}),
    },
  });
}

async function createAssignment({ organizationId, assignedByUserId, actorUserId, payload }) {
  await ensureBookingAndInspector({
    organizationId,
    bookingJobId: payload.bookingJobId,
    inspectorId: payload.inspectorId,
  });

  return prisma.$transaction(async (tx) => {
    const assignment = await tx.inspectionAssignment.create({
      data: {
        organizationId,
        bookingJobId: payload.bookingJobId,
        inspectorId: payload.inspectorId,
        assignedByUserId: assignedByUserId || null,
        roleType: payload.roleType,
        assignmentStatus: 'ASSIGNED',
        assignedDate: payload.assignedDate || new Date(),
        noOfDays: payload.noOfDays ?? null,
        manDays: payload.manDays ?? null,
        otHours: payload.otHours ?? null,
        remarks: payload.remarks || null,
        containerLinks: payload.containerIds?.length
          ? {
              create: payload.containerIds.map((bookingJobContainerId) => ({
                organizationId,
                bookingJobContainerId,
              })),
            }
          : undefined,
      },
      select: {
        id: true,
        bookingJobId: true,
        inspectorId: true,
        assignedByUserId: true,
        roleType: true,
        assignmentStatus: true,
        assignedDate: true,
        confirmedAt: true,
        startedAt: true,
        completedAt: true,
        noOfDays: true,
        manDays: true,
        otHours: true,
        remarks: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await recomputeBookingAssignmentStatus(tx, organizationId, payload.bookingJobId);

    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'ASSIGNMENT',
        entityId: assignment.id,
        action: 'ASSIGNMENT_CREATED',
        actorUserId: actorUserId || assignedByUserId || null,
        oldDataJson: null,
        newDataJson: {
          bookingJobId: assignment.bookingJobId,
          inspectorId: assignment.inspectorId,
          assignedByUserId: assignment.assignedByUserId,
          roleType: assignment.roleType,
          assignmentStatus: assignment.assignmentStatus,
          assignedDate: assignment.assignedDate,
          confirmedAt: assignment.confirmedAt,
          startedAt: assignment.startedAt,
          completedAt: assignment.completedAt,
          noOfDays: assignment.noOfDays,
          manDays: assignment.manDays,
          otHours: assignment.otHours,
          remarks: assignment.remarks,
        },
        metadataJson: {
          bookingJobId: assignment.bookingJobId,
          inspectorId: assignment.inspectorId,
          actorUserId: actorUserId || assignedByUserId || null,
          assignedByUserId: assignedByUserId || null,
          roleType: assignment.roleType,
          containerIds: payload.containerIds || [],
        },
      },
    });

    return assignment;
  });
}

function nextBookingStatusFromAssignments(currentBookingStatus, assignmentStatus) {
  if (assignmentStatus === 'IN_PROGRESS') return 'IN_INSPECTION';
  if (assignmentStatus === 'COMPLETED' && ['READY_FOR_ASSIGNMENT', 'IN_INSPECTION'].includes(currentBookingStatus)) {
    return 'COST_PENDING';
  }
  return currentBookingStatus;
}

async function updateAssignment({ organizationId, assignmentId, payload, actorUserId }) {
  const existing = await prisma.inspectionAssignment.findFirst({
    where: { id: assignmentId, organizationId },
    select: {
      id: true,
      bookingJobId: true,
      inspectorId: true,
      assignedByUserId: true,
      roleType: true,
      assignmentStatus: true,
      assignedDate: true,
      confirmedAt: true,
      startedAt: true,
      completedAt: true,
      noOfDays: true,
      manDays: true,
      otHours: true,
      remarks: true,
    },
  });

  if (!existing) {
    const err = new Error('Assignment not found');
    err.code = 'ASSIGNMENT_NOT_FOUND';
    throw err;
  }

  return prisma.$transaction(async (tx) => {
    if (payload.containerIds) {
      await tx.assignmentContainer.deleteMany({ where: { assignmentId } });
      if (payload.containerIds.length > 0) {
        await tx.assignmentContainer.createMany({
          data: payload.containerIds.map((bookingJobContainerId) => ({
            organizationId,
            assignmentId,
            bookingJobContainerId,
          })),
        });
      }
    }

    const assignment = await tx.inspectionAssignment.update({
      where: { id: assignmentId },
      data: {
        ...(payload.inspectorId !== undefined ? { inspectorId: payload.inspectorId } : {}),
        ...(payload.roleType !== undefined ? { roleType: payload.roleType } : {}),
        ...(payload.assignedDate !== undefined ? { assignedDate: payload.assignedDate || null } : {}),
        ...(payload.noOfDays !== undefined ? { noOfDays: payload.noOfDays ?? null } : {}),
        ...(payload.manDays !== undefined ? { manDays: payload.manDays ?? null } : {}),
        ...(payload.otHours !== undefined ? { otHours: payload.otHours ?? null } : {}),
        ...(payload.remarks !== undefined ? { remarks: payload.remarks || null } : {}),
      },
      select: {
        id: true,
        bookingJobId: true,
        inspectorId: true,
        assignedByUserId: true,
        roleType: true,
        assignmentStatus: true,
        assignedDate: true,
        confirmedAt: true,
        startedAt: true,
        completedAt: true,
        noOfDays: true,
        manDays: true,
        otHours: true,
        remarks: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await recomputeBookingAssignmentStatus(tx, organizationId, existing.bookingJobId);

    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'ASSIGNMENT',
        entityId: existing.id,
        action: 'ASSIGNMENT_UPDATED',
        actorUserId: actorUserId || null,
        oldDataJson: {
          bookingJobId: existing.bookingJobId,
          inspectorId: existing.inspectorId,
          assignedByUserId: existing.assignedByUserId,
          roleType: existing.roleType,
          assignmentStatus: existing.assignmentStatus,
          assignedDate: existing.assignedDate,
          confirmedAt: existing.confirmedAt,
          startedAt: existing.startedAt,
          completedAt: existing.completedAt,
          noOfDays: existing.noOfDays,
          manDays: existing.manDays,
          otHours: existing.otHours,
          remarks: existing.remarks,
        },
        newDataJson: {
          bookingJobId: assignment.bookingJobId,
          inspectorId: assignment.inspectorId,
          assignedByUserId: assignment.assignedByUserId,
          roleType: assignment.roleType,
          assignmentStatus: assignment.assignmentStatus,
          assignedDate: assignment.assignedDate,
          confirmedAt: assignment.confirmedAt,
          startedAt: assignment.startedAt,
          completedAt: assignment.completedAt,
          noOfDays: assignment.noOfDays,
          manDays: assignment.manDays,
          otHours: assignment.otHours,
          remarks: assignment.remarks,
        },
        metadataJson: {
          actorUserId: actorUserId || null,
          bookingJobId: existing.bookingJobId,
          updatedFields: Object.keys(payload || {}),
          containerIds: payload.containerIds || null,
        },
      },
    });

    return assignment;
  });
}

async function transitionAssignment({ organizationId, assignmentId, action, reason, actorUserId }) {
  const assignment = await prisma.inspectionAssignment.findFirst({
    where: { id: assignmentId, organizationId },
    select: {
      id: true,
      bookingJobId: true,
      inspectorId: true,
      roleType: true,
      assignmentStatus: true,
      assignedDate: true,
      confirmedAt: true,
      startedAt: true,
      completedAt: true,
      noOfDays: true,
      manDays: true,
      otHours: true,
      remarks: true,
    },
  });

  if (!assignment) {
    const err = new Error('Assignment not found');
    err.code = 'ASSIGNMENT_NOT_FOUND';
    throw err;
  }

  const current = assignment.assignmentStatus;
  const transitions = {
    confirm: { ...ASSIGNMENT_ACTION_RULES.confirm, patch: { confirmedAt: new Date() } },
    start: { ...ASSIGNMENT_ACTION_RULES.start, patch: { startedAt: new Date() } },
    complete: { ...ASSIGNMENT_ACTION_RULES.complete, patch: { completedAt: new Date() } },
    cancel: { ...ASSIGNMENT_ACTION_RULES.cancel, patch: { remarks: reason || null } },
  };

  const transition = transitions[action];
  if (!transition || !transition.from.includes(current)) {
    const err = new Error('Invalid assignment transition');
    err.code = 'ASSIGNMENT_INVALID_STATE';
    throw err;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.inspectionAssignment.update({
      where: { id: assignmentId },
      data: {
        assignmentStatus: transition.to,
        ...transition.patch,
      },
      select: {
        id: true,
        bookingJobId: true,
        inspectorId: true,
        roleType: true,
        assignmentStatus: true,
        assignedDate: true,
        confirmedAt: true,
        startedAt: true,
        completedAt: true,
        noOfDays: true,
        manDays: true,
        otHours: true,
        remarks: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await recomputeBookingAssignmentStatus(tx, organizationId, assignment.bookingJobId);

    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'ASSIGNMENT',
        entityId: assignment.id,
        action: `ASSIGNMENT_ACTION_${action.toUpperCase()}`,
        actorUserId: actorUserId || null,
        oldDataJson: {
          assignmentStatus: assignment.assignmentStatus,
          assignedDate: assignment.assignedDate,
          confirmedAt: assignment.confirmedAt,
          startedAt: assignment.startedAt,
          completedAt: assignment.completedAt,
          noOfDays: assignment.noOfDays,
          manDays: assignment.manDays,
          otHours: assignment.otHours,
          remarks: assignment.remarks,
        },
        newDataJson: {
          assignmentStatus: updated.assignmentStatus,
          assignedDate: updated.assignedDate,
          confirmedAt: updated.confirmedAt,
          startedAt: updated.startedAt,
          completedAt: updated.completedAt,
          noOfDays: updated.noOfDays,
          manDays: updated.manDays,
          otHours: updated.otHours,
          remarks: updated.remarks,
        },
        metadataJson: {
          action,
          reason: reason || null,
          actorUserId: actorUserId || null,
          bookingJobId: assignment.bookingJobId,
          inspectorId: assignment.inspectorId,
          roleType: assignment.roleType,
        },
      },
    });

    return updated;
  });
}

module.exports = { listAssignmentsByBooking, getAssignmentDetail, createAssignment, updateAssignment, transitionAssignment, getAssignmentNextAvailableActions };
