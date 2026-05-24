const { prisma } = require('../../lib/prisma');
const { getPaymentRequestNextAvailableActions, transitionPaymentRequest } = require('../payment-requests/service');
const { transitionBookingJob } = require('../booking-jobs/service');

function toPlainNumber(value) {
  if (value === undefined || value === null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function summarizeQueue(item) {
  if (item.requestStatus === 'PENDING_COORDINATOR_REVIEW') return 'coordinator-review';
  if (item.requestStatus === 'PENDING_FINANCE_REVIEW') return 'finance-review';
  if ((item.alerts || []).some((alert) => ['OPEN', 'ACKNOWLEDGED'].includes(alert.status) && alert.title === 'Paid request is missing payment proof')) return 'proof-follow-up';
  if (item.bookingJob?.costStatus === 'REVIEWING') return 'cost-review';
  if (item.bookingJob?.costStatus === 'READY') return 'cost-ready';
  if ((item._count?.alerts || 0) > 0) return 'alert-follow-up';
  return 'other';
}

function buildAlertSummary(item) {
  const alerts = item.alerts || [];
  const openItems = alerts.filter((alert) => ['OPEN', 'ACKNOWLEDGED'].includes(alert.status));
  return {
    total: alerts.length,
    open: openItems.length,
    acknowledged: alerts.filter((alert) => alert.status === 'ACKNOWLEDGED').length,
    resolved: alerts.filter((alert) => alert.status === 'RESOLVED').length,
    highestSeverity: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].find((level) => openItems.some((alert) => alert.severity === level)) || null,
    topOpenAlert: openItems[0]
      ? {
          id: openItems[0].id,
          alertType: openItems[0].alertType,
          severity: openItems[0].severity,
          status: openItems[0].status,
          title: openItems[0].title,
          detectedAt: openItems[0].detectedAt,
        }
      : null,
  };
}

function computePriority(item) {
  const alertCount = item._count?.alerts || 0;
  const ageSource = item.submittedAt || item.createdAt;
  const ageHours = ageSource ? Math.max((Date.now() - new Date(ageSource).getTime()) / 3600000, 0) : 0;
  const queue = summarizeQueue(item);
  const alertSummary = buildAlertSummary(item);
  let score = 0;
  if (queue === 'finance-review') score += 80;
  else if (queue === 'coordinator-review') score += 70;
  else if (queue === 'proof-follow-up') score += 60;
  else if (queue === 'cost-review') score += 55;
  else if (queue === 'cost-ready') score += 40;
  else if (queue === 'alert-follow-up') score += 35;
  score += Math.min(alertCount * 10, 30);
  score += Math.min(Math.floor(ageHours / 6) * 5, 25);
  if (alertSummary.highestSeverity === 'CRITICAL') score += 35;
  else if (alertSummary.highestSeverity === 'HIGH') score += 20;
  else if (alertSummary.highestSeverity === 'MEDIUM') score += 10;
  if (item.requestStatus === 'PAID') score -= 100;
  const level = score >= 90 ? 'critical' : score >= 65 ? 'high' : score >= 35 ? 'medium' : 'low';
  return { score, level, ageHours: Number(ageHours.toFixed(2)) };
}

function buildDecisionSummary(item) {
  const approvalSteps = item.approvalSteps || [];
  const latestDecision = approvalSteps[0] || null;
  const coordinatorDecision = approvalSteps.find((step) => step.stepType === 'COORDINATOR_REVIEW') || null;
  const financeDecision = approvalSteps.find((step) => step.stepType === 'FINANCE_REVIEW') || null;
  return {
    latestDecisionSummary: latestDecision ? { stepType: latestDecision.stepType, action: latestDecision.action, note: latestDecision.comment || null, actorUser: latestDecision.actorUser || null, actedAt: latestDecision.actedAt } : null,
    latestCoordinatorDecision: coordinatorDecision ? { action: coordinatorDecision.action, note: coordinatorDecision.comment || null, actorUser: coordinatorDecision.actorUser || null, actedAt: coordinatorDecision.actedAt } : null,
    latestFinanceDecision: financeDecision ? { action: financeDecision.action, note: financeDecision.comment || null, actorUser: financeDecision.actorUser || null, actedAt: financeDecision.actedAt } : null,
  };
}

function enrichApprovalItem(item) {
  const nextAvailableActions = getPaymentRequestNextAvailableActions(item);
  const availableActions = nextAvailableActions.filter((action) => action.enabled);
  const totalRequestedAmount = toPlainNumber(item.totalRequestedAmount) ?? 0;
  const totalApprovedAmount = toPlainNumber(item.totalApprovedAmount);
  const disbursedAmount = (item.disbursements || []).reduce((sum, row) => sum + (toPlainNumber(row.paidAmount) ?? 0), 0);
  const queue = summarizeQueue(item);
  const priority = computePriority(item);
  const alertSummary = buildAlertSummary(item);
  return {
    id: item.id,
    ...buildDecisionSummary(item),
    queue,
    priority,
    cta: {
      primaryAction: availableActions[0] || null,
      openPaymentRequestPath: `/payment-requests/${item.id}`,
      openBookingPath: item.bookingJobId ? `/booking-jobs/${item.bookingJobId}` : null,
      openTopAlertPath: alertSummary.topOpenAlert ? `/alerts/${alertSummary.topOpenAlert.id}` : null,
    },
    requestNo: item.requestNo,
    requestStatus: item.requestStatus,
    bookingJobId: item.bookingJobId,
    bookingJob: item.bookingJob,
    inspector: item.inspector,
    assignment: item.assignment,
    currencyClaim: item.currencyClaim,
    totalRequestedAmount,
    totalApprovedAmount,
    totalDisbursedAmount: Number(disbursedAmount.toFixed(2)),
    costStatus: item.bookingJob?.costStatus || null,
    costSummary: item.bookingJob?.costSummary || null,
    alerts: item.alerts || [],
    alertSummary,
    alertCount: item._count?.alerts || 0,
    availableActions,
    availableActionKeys: availableActions.map((action) => action.action),
    hasEnabledActions: availableActions.length > 0,
    submittedAt: item.submittedAt,
    approvedAt: item.approvedAt,
    paidAt: item.paidAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

async function getApprovalInbox({ organizationId, queue, bookingStatus, paymentStatus, page, pageSize, skip }) {
  const where = {
    organizationId,
    ...(paymentStatus ? { requestStatus: paymentStatus } : {}),
    ...(bookingStatus ? { bookingJob: { bookingStatus } } : {}),
    ...(queue === 'coordinator-review' ? { requestStatus: 'PENDING_COORDINATOR_REVIEW' } : {}),
    ...(queue === 'finance-review' ? { requestStatus: 'PENDING_FINANCE_REVIEW' } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.paymentRequest.count({ where }),
    prisma.paymentRequest.findMany({
      where,
      orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }],
      skip,
      take: pageSize,
      select: {
        id: true,
        bookingJobId: true,
        inspectorId: true,
        assignmentId: true,
        requestNo: true,
        requestStatus: true,
        currencyClaim: true,
        totalRequestedAmount: true,
        totalApprovedAmount: true,
        submittedAt: true,
        approvedAt: true,
        paidAt: true,
        createdAt: true,
        updatedAt: true,
        bookingJob: {
          select: {
            id: true,
            bookingNumber: true,
            referenceNo: true,
            bookingStatus: true,
            approvalStatus: true,
            costStatus: true,
            totalCostUsd: true,
            totalCostClaimUsd: true,
            client: { select: { id: true, name: true, code: true } },
            costSummary: { select: { totalCostUsd: true, totalClaimUsd: true, feeCostUsd: true, updatedAt: true } },
          },
        },
        inspector: { select: { id: true, fullName: true, inspectorType: true, country: true, city: true } },
        assignment: { select: { id: true, roleType: true, assignmentStatus: true, assignedDate: true } },
        approvalSteps: {
          orderBy: [{ actedAt: 'desc' }],
          take: 10,
          select: {
            stepType: true,
            action: true,
            comment: true,
            actedAt: true,
            actorUser: { select: { id: true, fullName: true, email: true } },
          },
        },
        disbursements: { select: { paidAmount: true } },
        alerts: {
          where: { status: { in: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] } },
          orderBy: [{ detectedAt: 'desc' }, { createdAt: 'desc' }],
          take: 5,
          select: {
            id: true,
            alertType: true,
            severity: true,
            status: true,
            title: true,
            detectedAt: true,
          },
        },
        _count: { select: { alerts: true } },
      },
    }),
  ]);

  const enriched = items
    .map(enrichApprovalItem)
    .filter((item) => !queue || item.queue === queue)
    .sort((a, b) => {
      if (b.priority.score !== a.priority.score) return b.priority.score - a.priority.score;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return {
    items: enriched,
    meta: { page, pageSize, total: enriched.length, totalPages: Math.max(Math.ceil(enriched.length / pageSize), 1) },
  };
}

async function getQueueViews({ organizationId }) {
  const [paymentRequests, bookings] = await Promise.all([
    prisma.paymentRequest.findMany({
      where: { organizationId },
      select: {
        id: true,
        requestStatus: true,
        totalRequestedAmount: true,
        totalApprovedAmount: true,
        alerts: { select: { title: true, status: true } },
        bookingJob: { select: { id: true, bookingStatus: true, costStatus: true } },
      },
    }),
    prisma.bookingJob.findMany({
      where: { organizationId },
      select: {
        id: true,
        bookingStatus: true,
        costStatus: true,
        totalCostUsd: true,
        _count: { select: { alerts: true, assignments: true, paymentRequests: true } },
      },
    }),
  ]);

  const queues = {
    coordinatorReview: paymentRequests.filter((row) => row.requestStatus === 'PENDING_COORDINATOR_REVIEW'),
    financeReview: paymentRequests.filter((row) => row.requestStatus === 'PENDING_FINANCE_REVIEW'),
    costReview: bookings.filter((row) => row.costStatus === 'REVIEWING'),
    costReady: bookings.filter((row) => row.costStatus === 'READY'),
    alertFollowUp: bookings.filter((row) => (row._count?.alerts || 0) > 0),
    proofFollowUp: paymentRequests.filter((row) => (row.alerts || []).some((alert) => ['OPEN', 'ACKNOWLEDGED'].includes(alert.status) && alert.title === 'Paid request is missing payment proof')),
  };

  return {
    queues: {
      coordinatorReview: {
        total: queues.coordinatorReview.length,
        totalRequestedAmount: queues.coordinatorReview.reduce((sum, row) => sum + (toPlainNumber(row.totalRequestedAmount) ?? 0), 0),
        highestPriorityScore: Math.max(0, ...queues.coordinatorReview.map((row) => computePriority({ ...row, _count: { alerts: 0 }, createdAt: new Date().toISOString() }).score)),
      },
      financeReview: {
        total: queues.financeReview.length,
        totalApprovedAmount: queues.financeReview.reduce((sum, row) => sum + (toPlainNumber(row.totalApprovedAmount) ?? 0), 0),
        highestPriorityScore: Math.max(0, ...queues.financeReview.map((row) => computePriority({ ...row, _count: { alerts: 0 }, createdAt: new Date().toISOString() }).score)),
      },
      costReview: {
        total: queues.costReview.length,
        totalCostUsd: queues.costReview.reduce((sum, row) => sum + (toPlainNumber(row.totalCostUsd) ?? 0), 0),
        highestPriorityScore: Math.max(0, ...queues.costReview.map((row) => computePriority({ ...row, _count: { alerts: row._count || { alerts: 0 } }, createdAt: new Date().toISOString(), bookingJob: row }).score)),
      },
      costReady: {
        total: queues.costReady.length,
        totalCostUsd: queues.costReady.reduce((sum, row) => sum + (toPlainNumber(row.totalCostUsd) ?? 0), 0),
        highestPriorityScore: Math.max(0, ...queues.costReady.map((row) => computePriority({ ...row, _count: { alerts: row._count?.alerts || 0 }, createdAt: new Date().toISOString(), bookingJob: row, alerts: [] }).score)),
      },
      alertFollowUp: {
        total: queues.alertFollowUp.length,
        totalCostUsd: queues.alertFollowUp.reduce((sum, row) => sum + (toPlainNumber(row.totalCostUsd) ?? 0), 0),
        highestPriorityScore: Math.max(0, ...queues.alertFollowUp.map((row) => computePriority({ ...row, _count: { alerts: row._count?.alerts || 0 }, createdAt: new Date().toISOString(), bookingJob: row, alerts: [] }).score)),
      },
      proofFollowUp: {
        total: queues.proofFollowUp.length,
        totalApprovedAmount: queues.proofFollowUp.reduce((sum, row) => sum + (toPlainNumber(row.totalApprovedAmount) ?? 0), 0),
        highestPriorityScore: Math.max(0, ...queues.proofFollowUp.map((row) => computePriority({ ...row, _count: { alerts: (row.alerts || []).length }, createdAt: new Date().toISOString() }).score)),
      },
    },
  };
}

function normalizeBulkQueuePayload(action, payload) {
  const data = (payload && payload.payload) ? payload.payload : (payload || {});
  if (['coordinator-reject', 'finance-reject'].includes(action) && !data.reason) {
    const err = new Error('reason is required for reject actions.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  if (action === 'finance-approve' && data.approvedAmount === undefined) {
    const err = new Error('approvedAmount is required for finance-approve bulk action.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return data;
}

async function bulkRunQueueAction({ organizationId, queue, action, itemIds, payload, actorUserId }) {
  const normalizedPayload = normalizeBulkQueuePayload(action, payload);
  const perItemPayload = new Map(((payload && (payload.itemsPayload || payload.perItemPayload)) || []).map((row) => [row.id, row.payload || row]));
  if (!Array.isArray(itemIds) || itemIds.length === 0) {
    const err = new Error('itemIds is required.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const results = [];
  for (const itemId of itemIds) {
    try {
      const itemPayload = normalizeBulkQueuePayload(action, perItemPayload.get(itemId) || normalizedPayload);
      let data;
      if (['coordinator-review', 'finance-review', 'alert-follow-up', 'other'].includes(queue)) {
        data = await transitionPaymentRequest({ organizationId, paymentRequestId: itemId, action, payload: itemPayload, actorUserId });
      } else if (['cost-review', 'cost-ready'].includes(queue)) {
        data = await transitionBookingJob({ organizationId, bookingJobId: itemId, action, actorUserId });
      } else {
        const err = new Error('Unsupported queue.');
        err.code = 'QUEUE_ACTION_UNSUPPORTED';
        throw err;
      }
      results.push({ id: itemId, ok: true, appliedPayload: itemPayload, data });
    } catch (err) {
      results.push({ id: itemId, ok: false, appliedPayload: perItemPayload.get(itemId) || normalizedPayload, error: { code: err.code || 'UNKNOWN_ERROR', message: err.message || 'Queue action failed.' } });
    }
  }

  return {
    items: results,
    summary: {
      queue,
      action,
      payload: normalizedPayload,
      usedPerItemPayload: perItemPayload.size > 0,
      requested: itemIds.length,
      succeeded: results.filter((row) => row.ok).length,
      failed: results.filter((row) => !row.ok).length,
    },
  };
}

module.exports = { getApprovalInbox, getQueueViews, bulkRunQueueAction };
