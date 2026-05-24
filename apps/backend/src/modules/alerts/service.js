const { prisma } = require('../../lib/prisma');

function toPlainNumber(value) {
  if (value === undefined || value === null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function alertSelect() {
  return {
    id: true,
    organizationId: true,
    bookingJobId: true,
    paymentRequestId: true,
    assignmentId: true,
    alertType: true,
    severity: true,
    title: true,
    description: true,
    status: true,
    detectedBy: true,
    detectedAt: true,
    resolvedByUserId: true,
    resolvedAt: true,
    createdAt: true,
    updatedAt: true,
    bookingJob: {
      select: {
        id: true,
        bookingNumber: true,
        referenceNo: true,
        bookingStatus: true,
        costStatus: true,
        totalCostUsd: true,
        totalCostClaimUsd: true,
        client: { select: { id: true, name: true, code: true } },
      },
    },
    paymentRequest: {
      select: {
        id: true,
        requestNo: true,
        requestStatus: true,
        currencyClaim: true,
        totalRequestedAmount: true,
        totalApprovedAmount: true,
        paidAt: true,
      },
    },
    assignment: {
      select: {
        id: true,
        roleType: true,
        assignmentStatus: true,
        assignedDate: true,
      },
    },
    resolvedByUser: {
      select: { id: true, fullName: true, email: true },
    },
  };
}

function buildAlertEntityRefs(item) {
  return {
    bookingJobId: item.bookingJobId,
    paymentRequestId: item.paymentRequestId,
    assignmentId: item.assignmentId,
  };
}

function computeAlertPriority(item) {
  const ageHours = Math.max((Date.now() - new Date(item.detectedAt).getTime()) / 3600000, 0);
  let score = 0;
  if (item.status === 'OPEN') score += 30;
  if (item.status === 'ACKNOWLEDGED') score += 15;
  if (item.severity === 'CRITICAL') score += 80;
  else if (item.severity === 'HIGH') score += 55;
  else if (item.severity === 'MEDIUM') score += 30;
  else if (item.severity === 'LOW') score += 10;
  if (item.alertType === 'DATA_MISMATCH') score += 20;
  if (item.alertType === 'PAYMENT_DELAY') score += 15;
  if (item.paymentRequestId) score += 10;
  score += Math.min(Math.floor(ageHours / 6) * 5, 25);
  const level = score >= 100 ? 'critical' : score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low';
  return { score, level, ageHours: Number(ageHours.toFixed(2)) };
}

function enrichAlert(item) {
  return {
    ...item,
    entityRefs: buildAlertEntityRefs(item),
    priority: computeAlertPriority(item),
  };
}

async function listAlerts({ organizationId, status, severity, alertType, detectedBy, entityType, entityId, page, pageSize, skip }) {
  const where = {
    organizationId,
    ...(status ? { status } : {}),
    ...(severity ? { severity } : {}),
    ...(alertType ? { alertType } : {}),
    ...(detectedBy ? { detectedBy } : {}),
  };

  if (entityType && entityId) {
    if (entityType === 'BOOKING_JOB') where.bookingJobId = entityId;
    if (entityType === 'PAYMENT_REQUEST') where.paymentRequestId = entityId;
    if (entityType === 'ASSIGNMENT') where.assignmentId = entityId;
  }

  const [total, items] = await Promise.all([
    prisma.alert.count({ where }),
    prisma.alert.findMany({
      where,
      orderBy: [{ detectedAt: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: pageSize,
      select: alertSelect(),
    }),
  ]);

  const enriched = items.map(enrichAlert).sort((a, b) => {
    if (b.priority.score !== a.priority.score) return b.priority.score - a.priority.score;
    return new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime();
  });

  return {
    items: enriched,
    meta: { page, pageSize, total, totalPages: Math.max(Math.ceil(total / pageSize), 1) },
  };
}

async function updateAlertStatus({ organizationId, alertId, status, actorUserId }) {
  const current = await prisma.alert.findFirst({ where: { id: alertId, organizationId }, select: { id: true, status: true, resolvedAt: true, resolvedByUserId: true } });
  if (!current) {
    const err = new Error('Alert not found');
    err.code = 'ALERT_NOT_FOUND';
    throw err;
  }

  if (!['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'DISMISSED'].includes(status)) {
    const err = new Error('Invalid alert status');
    err.code = 'ALERT_INVALID_STATUS';
    throw err;
  }

  const data = { status };
  if (['RESOLVED', 'DISMISSED'].includes(status)) {
    data.resolvedAt = new Date();
    data.resolvedByUserId = actorUserId || null;
  } else {
    data.resolvedAt = null;
    data.resolvedByUserId = null;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.alert.update({ where: { id: alertId }, data, select: alertSelect() });
    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'ALERT',
        entityId: alertId,
        action: `ALERT_STATUS_${status}`,
        actorUserId: actorUserId || null,
        oldDataJson: current,
        newDataJson: { status: updated.status, resolvedAt: updated.resolvedAt, resolvedByUserId: updated.resolvedByUserId },
        metadataJson: { alertId, status },
      },
    });
    return enrichAlert(updated);
  });
}

async function getAlertMonitoringSummary({ organizationId }) {
  const [alerts, openAlerts, bookings, paymentRequests] = await Promise.all([
    prisma.alert.findMany({ where: { organizationId }, select: { id: true, status: true, severity: true, alertType: true, detectedAt: true, paymentRequestId: true } }),
    prisma.alert.findMany({ where: { organizationId, status: { in: ['OPEN', 'ACKNOWLEDGED'] } }, select: { severity: true, alertType: true } }),
    prisma.bookingJob.count({ where: { organizationId, alerts: { some: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } } } } }),
    prisma.paymentRequest.count({ where: { organizationId, alerts: { some: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } } } } }),
  ]);

  return {
    totals: {
      total: alerts.length,
      open: alerts.filter((row) => row.status === 'OPEN').length,
      acknowledged: alerts.filter((row) => row.status === 'ACKNOWLEDGED').length,
      resolved: alerts.filter((row) => row.status === 'RESOLVED').length,
      dismissed: alerts.filter((row) => row.status === 'DISMISSED').length,
    },
    severity: {
      criticalOpen: openAlerts.filter((row) => row.severity === 'CRITICAL').length,
      highOpen: openAlerts.filter((row) => row.severity === 'HIGH').length,
      mediumOpen: openAlerts.filter((row) => row.severity === 'MEDIUM').length,
      lowOpen: openAlerts.filter((row) => row.severity === 'LOW').length,
    },
    entities: {
      bookingJobsWithOpenAlerts: bookings,
      paymentRequestsWithOpenAlerts: paymentRequests,
    },
    types: {
      dataMismatchOpen: openAlerts.filter((row) => row.alertType === 'DATA_MISMATCH').length,
      paymentDelayOpen: openAlerts.filter((row) => row.alertType === 'PAYMENT_DELAY').length,
      highFeeOpen: openAlerts.filter((row) => row.alertType === 'HIGH_FEE').length,
      highCostOpen: openAlerts.filter((row) => row.alertType === 'HIGH_COST').length,
    },
  };
}

async function bulkUpdateAlertStatus({ organizationId, alertIds, status, actorUserId }) {
  if (!Array.isArray(alertIds) || alertIds.length === 0) {
    const err = new Error('alertIds is required.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const results = [];
  for (const alertId of alertIds) {
    try {
      const updated = await updateAlertStatus({ organizationId, alertId, status, actorUserId });
      results.push({ id: alertId, ok: true, data: updated });
    } catch (err) {
      results.push({ id: alertId, ok: false, error: { code: err.code || 'UNKNOWN_ERROR', message: err.message || 'Failed to update alert.' } });
    }
  }

  return {
    items: results,
    summary: {
      requested: alertIds.length,
      succeeded: results.filter((row) => row.ok).length,
      failed: results.filter((row) => !row.ok).length,
      status,
    },
  };
}

module.exports = { listAlerts, updateAlertStatus, bulkUpdateAlertStatus, getAlertMonitoringSummary };
