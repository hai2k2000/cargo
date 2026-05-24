const { prisma } = require('../../lib/prisma');

function toPlainNumber(value) {
  if (value === undefined || value === null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

async function getDashboardOverview({ organizationId }) {
  const [bookingCounts, paymentCounts, alertCounts, costSummaryAgg, approvalInboxSample] = await Promise.all([
    prisma.bookingJob.groupBy({ by: ['bookingStatus'], where: { organizationId }, _count: { _all: true } }),
    prisma.paymentRequest.groupBy({ by: ['requestStatus'], where: { organizationId }, _count: { _all: true } }),
    prisma.alert.groupBy({ by: ['status', 'severity'], where: { organizationId }, _count: { _all: true } }),
    prisma.bookingCostSummary.aggregate({ where: { organizationId }, _sum: { totalCostUsd: true, totalClaimUsd: true, feeCostUsd: true } }),
    prisma.paymentRequest.findMany({
      where: { organizationId, requestStatus: { in: ['PENDING_COORDINATOR_REVIEW', 'PENDING_FINANCE_REVIEW', 'APPROVED', 'PAID'] } },
      orderBy: [{ updatedAt: 'desc' }],
      take: 5,
      select: {
        id: true,
        requestNo: true,
        requestStatus: true,
        totalRequestedAmount: true,
        totalApprovedAmount: true,
        bookingJob: { select: { id: true, bookingNumber: true, bookingStatus: true, costStatus: true } },
        approvalSteps: {
          orderBy: [{ actedAt: 'desc' }],
          take: 5,
          select: {
            stepType: true,
            action: true,
            comment: true,
            actedAt: true,
            actorUser: { select: { id: true, fullName: true, email: true } },
          },
        },
        _count: { select: { alerts: true } },
        updatedAt: true,
      },
    }),
  ]);

  const bookingStatus = Object.fromEntries(bookingCounts.map((row) => [row.bookingStatus, row._count._all]));
  const paymentStatus = Object.fromEntries(paymentCounts.map((row) => [row.requestStatus, row._count._all]));
  const openAlerts = alertCounts.filter((row) => ['OPEN', 'ACKNOWLEDGED'].includes(row.status));

  const topRiskBookings = await prisma.bookingJob.findMany({
    where: { organizationId, alerts: { some: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } } } },
    orderBy: [{ totalCostUsd: 'desc' }, { updatedAt: 'desc' }],
    take: 5,
    select: {
      id: true,
      bookingNumber: true,
      bookingStatus: true,
      costStatus: true,
      totalCostUsd: true,
      totalCostClaimUsd: true,
      _count: { select: { alerts: true, paymentRequests: true, assignments: true } },
      client: { select: { id: true, name: true, code: true } },
    },
  });

  const paymentRows = await prisma.paymentRequest.findMany({
    where: { organizationId },
    select: {
      requestStatus: true,
      totalRequestedAmount: true,
      totalApprovedAmount: true,
      disbursements: { select: { paidAmount: true, paymentProofAttachmentId: true } },
      alerts: { where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } }, select: { alertType: true, title: true } },
    },
  });

  const totals = {
    pendingCoordinatorRequestedUsd: 0,
    pendingFinanceRequestedUsd: 0,
    approvedButUnpaidUsd: 0,
    paidUsd: 0,
    overpaidExposureUsd: 0,
    missingProofExposureUsd: 0,
  };

  for (const row of paymentRows) {
    const requested = toPlainNumber(row.totalRequestedAmount) ?? 0;
    const approved = toPlainNumber(row.totalApprovedAmount) ?? requested;
    const disbursed = (row.disbursements || []).reduce((sum, item) => sum + (toPlainNumber(item.paidAmount) ?? 0), 0);
    if (row.requestStatus === 'PENDING_COORDINATOR_REVIEW') totals.pendingCoordinatorRequestedUsd += requested;
    if (row.requestStatus === 'PENDING_FINANCE_REVIEW') totals.pendingFinanceRequestedUsd += requested;
    if (row.requestStatus === 'APPROVED') totals.approvedButUnpaidUsd += Math.max(approved - disbursed, 0);
    if (row.requestStatus === 'PAID') totals.paidUsd += disbursed;
    if (disbursed > approved) totals.overpaidExposureUsd += Number((disbursed - approved).toFixed(2));
    if (row.requestStatus === 'PAID' && (row.disbursements || []).some((item) => !item.paymentProofAttachmentId)) {
      totals.missingProofExposureUsd += disbursed;
    }
  }

  const approvalInboxRows = await prisma.paymentRequest.findMany({
    where: { organizationId },
    orderBy: [{ updatedAt: 'desc' }],
    take: 10,
    select: {
      id: true,
      requestNo: true,
      requestStatus: true,
      totalRequestedAmount: true,
      totalApprovedAmount: true,
      updatedAt: true,
      alerts: { where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } }, select: { title: true, severity: true, status: true } },
      disbursements: { select: { paidAmount: true, paymentProofAttachmentId: true } },
      bookingJob: { select: { id: true, bookingNumber: true, bookingStatus: true, costStatus: true } },
      approvalSteps: {
        orderBy: [{ actedAt: 'desc' }],
        take: 5,
        select: {
          stepType: true,
          action: true,
          comment: true,
          actedAt: true,
          actorUser: { select: { id: true, fullName: true, email: true } },
        },
      },
    },
  });

  return {
    kpis: {
      bookingsTotal: Object.values(bookingStatus).reduce((sum, value) => sum + value, 0),
      bookingsPendingApproval: bookingStatus.PENDING_APPROVAL || 0,
      paymentsPendingCoordinator: paymentStatus.PENDING_COORDINATOR_REVIEW || 0,
      paymentsPendingFinance: paymentStatus.PENDING_FINANCE_REVIEW || 0,
      openAlerts: openAlerts.reduce((sum, row) => sum + row._count._all, 0),
      totalCostUsd: toPlainNumber(costSummaryAgg._sum.totalCostUsd) ?? 0,
      totalClaimUsd: toPlainNumber(costSummaryAgg._sum.totalClaimUsd) ?? 0,
      totalFeeUsd: toPlainNumber(costSummaryAgg._sum.feeCostUsd) ?? 0,
    },
    workload: {
      bookingStatus,
      paymentStatus,
      openAlertsBySeverity: {
        critical: openAlerts.filter((row) => row.severity === 'CRITICAL').reduce((sum, row) => sum + row._count._all, 0),
        high: openAlerts.filter((row) => row.severity === 'HIGH').reduce((sum, row) => sum + row._count._all, 0),
        medium: openAlerts.filter((row) => row.severity === 'MEDIUM').reduce((sum, row) => sum + row._count._all, 0),
        low: openAlerts.filter((row) => row.severity === 'LOW').reduce((sum, row) => sum + row._count._all, 0),
      },
    },
    recentApprovalItems: approvalInboxSample.map((row) => ({
      id: row.id,
      requestNo: row.requestNo,
      requestStatus: row.requestStatus,
      totalRequestedAmount: toPlainNumber(row.totalRequestedAmount),
      totalApprovedAmount: toPlainNumber(row.totalApprovedAmount),
      alertCount: row._count.alerts,
      updatedAt: row.updatedAt,
      bookingJob: row.bookingJob,
      latestDecisionSummary: row.approvalSteps[0]
        ? {
            stepType: row.approvalSteps[0].stepType,
            action: row.approvalSteps[0].action,
            note: row.approvalSteps[0].comment || null,
            actorUser: row.approvalSteps[0].actorUser || null,
            actedAt: row.approvalSteps[0].actedAt,
          }
        : null,
    })),
    widgets: {
      financeExposure: {
        approvedButUnpaidCount: paymentStatus.APPROVED || 0,
        approvedButUnpaidUsd: Number(totals.approvedButUnpaidUsd.toFixed(2)),
        pendingCoordinatorRequestedUsd: Number(totals.pendingCoordinatorRequestedUsd.toFixed(2)),
        pendingFinanceRequestedUsd: Number(totals.pendingFinanceRequestedUsd.toFixed(2)),
        paidCount: paymentStatus.PAID || 0,
        paidUsd: Number(totals.paidUsd.toFixed(2)),
        overpaidExposureUsd: Number(totals.overpaidExposureUsd.toFixed(2)),
        missingProofExposureUsd: Number(totals.missingProofExposureUsd.toFixed(2)),
      },
      topRiskBookings: topRiskBookings.map((row) => ({
        id: row.id,
        bookingNumber: row.bookingNumber,
        bookingStatus: row.bookingStatus,
        costStatus: row.costStatus,
        totalCostUsd: toPlainNumber(row.totalCostUsd),
        totalCostClaimUsd: toPlainNumber(row.totalCostClaimUsd),
        alertCount: row._count.alerts,
        paymentRequestCount: row._count.paymentRequests,
        assignmentCount: row._count.assignments,
        client: row.client,
      })),
      anomalyExposure: {
        openDataMismatchCount: openAlerts.filter((row) => row.alertType === 'DATA_MISMATCH').reduce((sum, row) => sum + row._count._all, 0),
        openPaymentDelayCount: openAlerts.filter((row) => row.alertType === 'PAYMENT_DELAY').reduce((sum, row) => sum + row._count._all, 0),
        openHighFeeCount: openAlerts.filter((row) => row.alertType === 'HIGH_FEE').reduce((sum, row) => sum + row._count._all, 0),
        openHighCostCount: openAlerts.filter((row) => row.alertType === 'HIGH_COST').reduce((sum, row) => sum + row._count._all, 0),
        overpaidExposureUsd: Number(totals.overpaidExposureUsd.toFixed(2)),
        missingProofExposureUsd: Number(totals.missingProofExposureUsd.toFixed(2)),
      },
      pendingActionQueues: {
        coordinatorReview: {
          total: paymentStatus.PENDING_COORDINATOR_REVIEW || 0,
          requestedUsd: Number(totals.pendingCoordinatorRequestedUsd.toFixed(2)),
        },
        financeReview: {
          total: paymentStatus.PENDING_FINANCE_REVIEW || 0,
          requestedUsd: Number(totals.pendingFinanceRequestedUsd.toFixed(2)),
        },
        proofFollowUp: {
          total: paymentRows.filter((row) => row.requestStatus === 'PAID' && (row.disbursements || []).some((item) => !item.paymentProofAttachmentId)).length,
          exposureUsd: Number(totals.missingProofExposureUsd.toFixed(2)),
        },
        alertFollowUp: {
          total: openAlerts.length,
        },
      },
      topRiskPaymentRequests: approvalInboxRows
        .map((row) => {
          const approved = toPlainNumber(row.totalApprovedAmount) ?? toPlainNumber(row.totalRequestedAmount) ?? 0;
          const disbursed = (row.disbursements || []).reduce((sum, item) => sum + (toPlainNumber(item.paidAmount) ?? 0), 0);
          const hasMissingProof = row.requestStatus === 'PAID' && (row.disbursements || []).some((item) => !item.paymentProofAttachmentId);
          const riskScore = (row.alerts || []).length * 20 + (hasMissingProof ? 30 : 0) + (disbursed > approved ? 25 : 0);
          return {
            id: row.id,
            requestNo: row.requestNo,
            requestStatus: row.requestStatus,
            bookingJob: row.bookingJob,
            totalApprovedAmount: toPlainNumber(row.totalApprovedAmount),
            totalRequestedAmount: toPlainNumber(row.totalRequestedAmount),
            alertCount: (row.alerts || []).length,
            hasMissingProof,
            isOverpaid: disbursed > approved,
            riskScore,
            updatedAt: row.updatedAt,
            latestDecisionSummary: row.approvalSteps[0]
              ? {
                  stepType: row.approvalSteps[0].stepType,
                  action: row.approvalSteps[0].action,
                  note: row.approvalSteps[0].comment || null,
                  actorUser: row.approvalSteps[0].actorUser || null,
                  actedAt: row.approvalSteps[0].actedAt,
                }
              : null,
          };
        })
        .sort((a, b) => b.riskScore - a.riskScore || new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 5),
      nextBestActions: [
        {
          key: 'proof-follow-up',
          total: paymentRows.filter((row) => row.requestStatus === 'PAID' && (row.disbursements || []).some((item) => !item.paymentProofAttachmentId)).length,
          priority: 'high',
        },
        {
          key: 'finance-review',
          total: paymentStatus.PENDING_FINANCE_REVIEW || 0,
          priority: 'high',
        },
        {
          key: 'coordinator-review',
          total: paymentStatus.PENDING_COORDINATOR_REVIEW || 0,
          priority: 'medium',
        },
      ].sort((a, b) => b.total - a.total),
    },
  };
}

module.exports = { getDashboardOverview };
