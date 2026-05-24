const { prisma, listBoardRecordCustomValuesByBookingIds, bookingJobDetailSelect, getBookingNextAvailableActions } = require('../lib');

async function listBookingJobs({ organizationId, search, clientId, bookingStatus, caseStage, caseSubstatus, matchingStatus, assignmentStatus, approvalStatus, evidenceStatus, finalizationStatus, isBlocked, page, pageSize, skip }) {
  const where = {
    organizationId,
    ...(clientId ? { clientId } : {}),
    ...(bookingStatus ? { bookingStatus } : {}),
    ...(caseStage ? { caseStage } : {}),
    ...(caseSubstatus ? { caseSubstatus } : {}),
    ...(matchingStatus ? { matchingStatus } : {}),
    ...(assignmentStatus ? { assignmentStatus } : {}),
    ...(approvalStatus ? { approvalStatus } : {}),
    ...(evidenceStatus ? { evidenceStatus } : {}),
    ...(finalizationStatus ? { finalizationStatus } : {}),
    ...(typeof isBlocked === 'boolean' ? { isBlocked } : {}),
    ...(search ? { OR: [
      { bookingNumber: { contains: search, mode: 'insensitive' } },
      { referenceNo: { contains: search, mode: 'insensitive' } },
      { sourceReference: { contains: search, mode: 'insensitive' } },
      { supplierName: { contains: search, mode: 'insensitive' } },
      { nextAction: { contains: search, mode: 'insensitive' } },
      { blockedReason: { contains: search, mode: 'insensitive' } },
      { client: { name: { contains: search, mode: 'insensitive' } } },
      { partner: { companyName: { contains: search, mode: 'insensitive' } } },
      { location: { locationName: { contains: search, mode: 'insensitive' } } },
    ] } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.bookingJob.count({ where }),
    prisma.bookingJob.findMany({
      where,
      orderBy: [{ isBlocked: 'desc' }, { inspectionDateLast: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: pageSize,
      select: {
        id: true, bookingNumber: true, referenceNo: true, sourceReference: true, supplierName: true, partnerId: true, locationId: true, sourceChannel: true, externalRequestRef: true, country: true, city: true, inspectionDateLast: true, totalItems: true, totalContainers: true, bookingStatus: true, caseStage: true, caseSubstatus: true, matchingStatus: true, assignmentStatus: true, approvalStatus: true, costStatus: true, riskLevel: true, chatApp: true, evidenceStatus: true, cloudUploadStatus: true, verifycargoStatus: true, finalizationStatus: true, nextAction: true, lastCheckInAt: true, isBlocked: true, blockedReason: true, totalCostUsd: true, totalCostRmb: true, totalCostClaimUsd: true, remarks: true, certificateRequested: true, certificateReceived: true, certificateVerified: true, customFieldsJson: true,
        client: { select: { id: true, name: true, code: true } },
        partner: { select: { id: true, partnerType: true, companyName: true, contactPerson: true, phone: true, email: true, city: true, country: true, status: true } },
        location: { select: { id: true, partnerId: true, locationType: true, locationName: true, personInCharge: true, phone: true, email: true, city: true, country: true, status: true } },
        coordinator: { select: { id: true, fullName: true, email: true } },
        leadInspector: { select: { id: true, fullName: true, country: true, city: true } },
        raPtOwner: { select: { id: true, fullName: true, email: true } },
        currentOwner: { select: { id: true, fullName: true, email: true } },
        costSummary: { select: { bookingJobId: true, baseCostUsd: true, feeCostUsd: true, transportCostUsd: true, otherCostUsd: true, otCostUsd: true, totalCostUsd: true, totalCostRmb: true, totalClaimUsd: true, updatedAt: true } },
        documents: { orderBy: { createdAt: 'asc' }, select: { id: true, category: true, label: true, isCertificate: true } },
        reportAssets: { orderBy: { createdAt: 'asc' }, select: { id: true, label: true, lotRef: true, containerRef: true } },
        _count: { select: { containers: true, matches: true, assignments: true, paymentRequests: true, alerts: true } },
        createdAt: true, updatedAt: true,
      },
    }),
  ]);

  const customValues = await listBoardRecordCustomValuesByBookingIds({ organizationId, bookingJobIds: items.map((item) => item.id) });
  const valuesByBooking = new Map();
  customValues.forEach((entry) => { if (!valuesByBooking.has(entry.bookingJobId)) valuesByBooking.set(entry.bookingJobId, {}); valuesByBooking.get(entry.bookingJobId)[entry.columnDefinition.key] = entry.valueJson; });

  const enrichedItems = items.map((item) => {
    const nextAvailableActions = getBookingNextAvailableActions(item);
    const availableActions = nextAvailableActions.filter((action) => action.enabled);
    return {
      ...item,
      operationalSignals: { blocked: item.isBlocked, hasAlerts: item._count.alerts > 0, hasPayments: item._count.paymentRequests > 0, evidenceReady: item.evidenceStatus === 'READY', finalizationReady: item.finalizationStatus === 'READY' || item.finalizationStatus === 'COMPLETED' },
      availableActions,
      availableActionKeys: availableActions.map((action) => action.action),
      hasEnabledActions: availableActions.length > 0,
      customFields: { ...(item.customFieldsJson && typeof item.customFieldsJson === 'object' ? item.customFieldsJson : {}), ...(valuesByBooking.get(item.id) || {}) },
    };
  });

  return { items: enrichedItems, meta: { page, pageSize, total, totalPages: Math.max(Math.ceil(total / pageSize), 1) } };
}

async function getBookingJobDetail({ organizationId, bookingJobId }) {
  const booking = await prisma.bookingJob.findFirst({ where: { id: bookingJobId, organizationId }, select: bookingJobDetailSelect() });
  if (!booking) { const err = new Error('Booking job not found'); err.code = 'BOOKING_JOB_NOT_FOUND'; throw err; }

  const [latestActivity, activityRows, assignmentsExpanded, workLogAggregate] = await Promise.all([
    prisma.activityLog.findFirst({ where: { organizationId, entityType: 'BOOKING_JOB', entityId: bookingJobId }, orderBy: { createdAt: 'desc' }, select: { id: true, action: true, actorUserId: true, metadataJson: true, createdAt: true, actorUser: { select: { id: true, fullName: true, email: true } } } }),
    prisma.activityLog.findMany({ where: { organizationId, entityType: 'BOOKING_JOB', entityId: bookingJobId }, orderBy: { createdAt: 'desc' }, select: { action: true, createdAt: true }, take: 50 }),
    prisma.inspectionAssignment.findMany({ where: { organizationId, bookingJobId }, orderBy: [{ createdAt: 'desc' }], select: { id: true, inspectorId: true, roleType: true, assignmentStatus: true, assignedDate: true, confirmedAt: true, startedAt: true, completedAt: true, noOfDays: true, manDays: true, otHours: true, remarks: true, inspector: { select: { id: true, fullName: true, inspectorType: true, country: true, city: true } }, assignedByUser: { select: { id: true, fullName: true, email: true } }, containerLinks: { select: { bookingJobContainer: { select: { id: true, containerNumber: true } } } }, workLogs: { select: { id: true, workDate: true, noOfDays: true, manDays: true, otHours: true, city: true, remarks: true, createdAt: true }, orderBy: [{ workDate: 'desc' }, { createdAt: 'desc' }], take: 3 }, _count: { select: { workLogs: true } }, createdAt: true, updatedAt: true } }),
    prisma.assignmentWorkLog.aggregate({ where: { organizationId, assignment: { bookingJobId } }, _count: { id: true }, _sum: { noOfDays: true, manDays: true, otHours: true }, _max: { workDate: true }, _min: { workDate: true } }),
  ]);

  const activitySummary = { total: activityRows.length, latestAt: activityRows[0]?.createdAt || null, actions: activityRows.reduce((acc, row) => { acc[row.action] = (acc[row.action] || 0) + 1; return acc; }, {}) };
  const assignmentStatusCounts = assignmentsExpanded.reduce((acc, assignment) => { acc[assignment.assignmentStatus] = (acc[assignment.assignmentStatus] || 0) + 1; return acc; }, {});
  const operationalSummary = {
    assignments: {
      total: assignmentsExpanded.length,
      byStatus: assignmentStatusCounts,
      inspectors: Array.from(new Set(assignmentsExpanded.map((item) => item.inspector?.fullName).filter(Boolean))),
      latestAssignedAt: assignmentsExpanded.map((item) => item.assignedDate).filter(Boolean).sort().slice(-1)[0] || null,
      latestCompletedAt: assignmentsExpanded.map((item) => item.completedAt).filter(Boolean).sort().slice(-1)[0] || null,
    },
    workLogs: {
      total: workLogAggregate._count.id,
      dateRange: { from: workLogAggregate._min.workDate || null, to: workLogAggregate._max.workDate || null },
      totals: { noOfDays: workLogAggregate._sum.noOfDays || null, manDays: workLogAggregate._sum.manDays || null, otHours: workLogAggregate._sum.otHours || null },
    },
  };

  return { ...booking, latestActivity, activitySummary, assignmentsExpanded, operationalSummary, nextAvailableActions: getBookingNextAvailableActions(booking) };
}

module.exports = { listBookingJobs, getBookingJobDetail };
