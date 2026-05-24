const { prisma } = require('../../lib/prisma');
const { PAYMENT_REQUEST_ACTION_METADATA } = require('../../contracts/actions');

const PAYMENT_REQUEST_ACTION_RULES = {
  submit: {
    from: ['DRAFT', 'REJECTED'],
    to: 'PENDING_COORDINATOR_REVIEW',
    stepType: 'SUBMISSION',
    approvalAction: 'SUBMIT',
    applyFields: () => ({ submittedAt: new Date(), reviewedAt: null, approvedAt: null, paidAt: null }),
  },
  'coordinator-approve': {
    from: ['PENDING_COORDINATOR_REVIEW'],
    to: 'PENDING_FINANCE_REVIEW',
    stepType: 'COORDINATOR_REVIEW',
    approvalAction: 'APPROVE',
    applyFields: () => ({ reviewedAt: new Date() }),
  },
  'coordinator-reject': {
    from: ['PENDING_COORDINATOR_REVIEW'],
    to: 'REJECTED',
    stepType: 'COORDINATOR_REVIEW',
    approvalAction: 'REJECT',
    applyFields: ({ reason }) => ({ reviewedAt: new Date(), remarks: reason || null }),
  },
  'finance-approve': {
    from: ['PENDING_FINANCE_REVIEW'],
    to: 'APPROVED',
    stepType: 'FINANCE_REVIEW',
    approvalAction: 'APPROVE',
    applyFields: ({ approvedAmount }) => ({ approvedAt: new Date(), totalApprovedAmount: approvedAmount ?? undefined }),
  },
  'finance-reject': {
    from: ['PENDING_FINANCE_REVIEW'],
    to: 'REJECTED',
    stepType: 'FINANCE_REVIEW',
    approvalAction: 'REJECT',
    applyFields: ({ reason }) => ({ reviewedAt: new Date(), remarks: reason || null }),
  },
  'mark-paid': {
    from: ['APPROVED'],
    to: 'PAID',
    stepType: 'PAYMENT_CONFIRMATION',
    approvalAction: 'MARK_PAID',
    applyFields: ({ approvedAmount, paidAt }) => ({ paidAt: paidAt || new Date(), totalApprovedAmount: approvedAmount ?? undefined }),
  },
};

function paymentInvoiceSelect() {
  return {
    id: true,
    paymentRequestId: true,
    invoiceNumber: true,
    invoiceDate: true,
    invoiceName: true,
    invoiceAddress: true,
    invoiceIdNumber: true,
    billToName: true,
    billToAddress: true,
    currency: true,
    subtotalAmount: true,
    totalAmount: true,
    invoicePayloadJson: true,
    createdAt: true,
    updatedAt: true,
  };
}

function paymentAttachmentSelect() {
  return {
    id: true,
    paymentRequestId: true,
    attachmentType: true,
    fileName: true,
    fileUrl: true,
    mimeType: true,
    fileSize: true,
    uploadedByUserId: true,
    uploadedAt: true,
    createdAt: true,
    uploadedByUser: {
      select: { id: true, fullName: true, email: true },
    },
  };
}

function serializePaymentAttachment(item) {
  return {
    ...item,
    fileSize: item.fileSize == null ? null : item.fileSize.toString(),
  };
}

function paymentDisbursementSelect() {
  return {
    id: true,
    paymentRequestId: true,
    paymentMethod: true,
    paidAmount: true,
    currency: true,
    paidAt: true,
    transactionReference: true,
    paidByUserId: true,
    paymentProofAttachmentId: true,
    notes: true,
    createdAt: true,
    paidByUser: {
      select: { id: true, fullName: true, email: true },
    },
    paymentProofAttachment: {
      select: {
        id: true,
        fileName: true,
        fileUrl: true,
        attachmentType: true,
      },
    },
  };
}

function paymentRequestLineSelect() {
  return {
    id: true,
    paymentRequestId: true,
    lineType: true,
    description: true,
    workDate: true,
    quantity: true,
    unit: true,
    unitPrice: true,
    currency: true,
    amount: true,
    exchangeRate: true,
    amountUsd: true,
    amountRmb: true,
    remarks: true,
    sortOrder: true,
    createdAt: true,
    updatedAt: true,
  };
}

function paymentAlertSelect() {
  return {
    id: true,
    alertType: true,
    severity: true,
    title: true,
    description: true,
    status: true,
    detectedBy: true,
    resolvedAt: true,
    createdAt: true,
    updatedAt: true,
  };
}

function paymentRequestSelect() {
  return {
    id: true,
    bookingJobId: true,
    inspectorId: true,
    assignmentId: true,
    requestNo: true,
    submittedByUserId: true,
    sourceChannel: true,
    paymentMethod: true,
    currencyClaim: true,
    requestStatus: true,
    totalRequestedAmount: true,
    totalApprovedAmount: true,
    invoiceDate: true,
    invoiceNumber: true,
    paypalFeePercent: true,
    bankTransferFeePercent: true,
    remarks: true,
    submittedAt: true,
    reviewedAt: true,
    approvedAt: true,
    paidAt: true,
    bookingJob: {
      select: {
        id: true,
        bookingNumber: true,
        referenceNo: true,
        bookingStatus: true,
        approvalStatus: true,
        client: {
          select: { id: true, name: true, code: true },
        },
      },
    },
    inspector: {
      select: {
        id: true,
        fullName: true,
        inspectorType: true,
        country: true,
        city: true,
        paypalEmail: true,
        bankAccountName: true,
        bankAccountNumber: true,
        bankName: true,
      },
    },
    assignment: {
      select: {
        id: true,
        roleType: true,
        assignmentStatus: true,
        assignedDate: true,
        completedAt: true,
      },
    },
    submittedByUser: {
      select: { id: true, fullName: true, email: true },
    },
    lines: {
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: paymentRequestLineSelect(),
    },
    invoices: {
      orderBy: [{ createdAt: 'desc' }],
      select: paymentInvoiceSelect(),
    },
    attachments: {
      orderBy: [{ uploadedAt: 'desc' }, { createdAt: 'desc' }],
      select: paymentAttachmentSelect(),
    },
    disbursements: {
      orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
      select: paymentDisbursementSelect(),
    },
    approvalSteps: {
      orderBy: [{ actedAt: 'desc' }],
      take: 10,
      select: {
        id: true,
        stepType: true,
        action: true,
        actorUserId: true,
        comment: true,
        fromStatus: true,
        toStatus: true,
        actedAt: true,
        actorUser: { select: { id: true, fullName: true, email: true } },
      },
    },
    alerts: {
      orderBy: [{ createdAt: 'desc' }],
      select: paymentAlertSelect(),
    },
    _count: {
      select: {
        lines: true,
        invoices: true,
        attachments: true,
        approvalSteps: true,
        disbursements: true,
        alerts: true,
      },
    },
    createdAt: true,
    updatedAt: true,
  };
}

function toNumberOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function toPlainNumber(value) {
  if (value === undefined || value === null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function getPaymentRequestNextAvailableActions(item) {
  return Object.entries(PAYMENT_REQUEST_ACTION_RULES).map(([action, rule]) => {
    if (!rule.from.includes(item.requestStatus)) {
      return {
        action,
        enabled: false,
        reason: `Action ${action} is not allowed when requestStatus=${item.requestStatus}.`,
        ...PAYMENT_REQUEST_ACTION_METADATA[action],
      };
    }
    return {
      action,
      enabled: true,
      nextStatus: rule.to,
      reason: null,
      ...PAYMENT_REQUEST_ACTION_METADATA[action],
    };
  });
}

function buildPaymentReconciliationSummary(item) {
  const totalRequestedAmount = toPlainNumber(item.totalRequestedAmount) ?? 0;
  const totalApprovedAmount = toPlainNumber(item.totalApprovedAmount);
  const totalDisbursedAmount = (item.disbursements || []).reduce((sum, row) => sum + (toPlainNumber(row.paidAmount) ?? 0), 0);
  const targetAmount = totalApprovedAmount ?? totalRequestedAmount;
  const remainingPayableAmount = Number((targetAmount - totalDisbursedAmount).toFixed(2));
  const isFullyPaid = remainingPayableAmount <= 0 && targetAmount > 0;
  const isOverpaid = totalDisbursedAmount > targetAmount;
  const isUnderpaid = totalDisbursedAmount < targetAmount && item.requestStatus === 'PAID';

  return {
    currency: item.currencyClaim,
    totalRequestedAmount,
    totalApprovedAmount,
    totalDisbursedAmount: Number(totalDisbursedAmount.toFixed(2)),
    remainingPayableAmount,
    isFullyPaid,
    isOverpaid,
    isUnderpaid,
    targetAmount,
  };
}

function mapReconciliationFlagToAlert(flag) {
  const mapping = {
    OVERPAID: { alertType: 'HIGH_FEE', severity: 'HIGH', title: 'Payment request overpaid' },
    UNDERPAID_BUT_MARKED_PAID: { alertType: 'PAYMENT_DELAY', severity: 'HIGH', title: 'Payment request marked paid but still underpaid' },
    APPROVED_WITHOUT_DISBURSEMENT: { alertType: 'PAYMENT_DELAY', severity: 'MEDIUM', title: 'Approved request has no disbursement yet' },
    PAID_WITHOUT_DISBURSEMENT: { alertType: 'DATA_MISMATCH', severity: 'CRITICAL', title: 'Paid request has no disbursement record' },
    PAID_WITHOUT_PROOF: { alertType: 'DATA_MISMATCH', severity: 'MEDIUM', title: 'Paid request is missing payment proof' },
    MISSING_APPROVED_AMOUNT: { alertType: 'DATA_MISMATCH', severity: 'MEDIUM', title: 'Approved or paid request is missing approved amount' },
  };
  return mapping[flag.code] || null;
}

function buildPaymentReconciliationFlags(item, summary) {
  const flags = [];
  const disbursements = item.disbursements || [];
  if (summary.isOverpaid) flags.push({ code: 'OVERPAID', severity: 'HIGH', message: 'Total disbursed amount is greater than the target payable amount.' });
  if (summary.isUnderpaid) flags.push({ code: 'UNDERPAID_BUT_MARKED_PAID', severity: 'HIGH', message: 'Request is marked PAID but disbursed amount is still below target.' });
  if (item.requestStatus === 'APPROVED' && disbursements.length === 0) flags.push({ code: 'APPROVED_WITHOUT_DISBURSEMENT', severity: 'MEDIUM', message: 'Request is approved but no disbursement record exists yet.' });
  if (item.requestStatus === 'PAID' && disbursements.length === 0) flags.push({ code: 'PAID_WITHOUT_DISBURSEMENT', severity: 'CRITICAL', message: 'Request is marked PAID but no disbursement record exists.' });
  if (item.requestStatus === 'PAID' && disbursements.some((row) => !row.paymentProofAttachmentId)) flags.push({ code: 'PAID_WITHOUT_PROOF', severity: 'MEDIUM', message: 'At least one disbursement is missing a payment proof attachment.' });
  if ((summary.totalApprovedAmount ?? null) == null && ['APPROVED', 'PAID'].includes(item.requestStatus)) flags.push({ code: 'MISSING_APPROVED_AMOUNT', severity: 'MEDIUM', message: 'Request reached approved/paid state without an approved amount.' });
  return flags;
}

async function syncPaymentRequestAlerts(tx, organizationId, enrichedRequest) {
  const supportedFlagCodes = ['OVERPAID', 'UNDERPAID_BUT_MARKED_PAID', 'APPROVED_WITHOUT_DISBURSEMENT', 'PAID_WITHOUT_DISBURSEMENT', 'PAID_WITHOUT_PROOF', 'MISSING_APPROVED_AMOUNT'];
  const activeFlags = enrichedRequest.reconciliationFlags || [];
  const activeByCode = new Map(activeFlags.map((flag) => [flag.code, flag]));
  const existingAlerts = await tx.alert.findMany({
    where: { organizationId, paymentRequestId: enrichedRequest.id, detectedBy: 'SYSTEM', status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
    select: { id: true, title: true, description: true, alertType: true, status: true },
  });

  for (const flagCode of supportedFlagCodes) {
    const alertSpec = mapReconciliationFlagToAlert({ code: flagCode });
    if (!alertSpec) continue;
    const existing = existingAlerts.find((row) => row.title === alertSpec.title);
    const activeFlag = activeByCode.get(flagCode);
    if (activeFlag && !existing) {
      await tx.alert.create({ data: { organizationId, paymentRequestId: enrichedRequest.id, alertType: alertSpec.alertType, severity: alertSpec.severity, title: alertSpec.title, description: activeFlag.message, status: 'OPEN', detectedBy: 'SYSTEM' } });
    }
    if (!activeFlag && existing) {
      await tx.alert.update({ where: { id: existing.id }, data: { status: 'RESOLVED', resolvedAt: new Date() } });
    }
  }
}

function buildPaymentAlertSummary(alerts) {
  const items = alerts || [];
  const openItems = items.filter((alert) => ['OPEN', 'ACKNOWLEDGED'].includes(alert.status));
  return {
    total: items.length,
    open: openItems.length,
    resolved: items.filter((alert) => alert.status === 'RESOLVED').length,
    acknowledged: items.filter((alert) => alert.status === 'ACKNOWLEDGED').length,
    highestSeverity: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].find((level) => openItems.some((alert) => alert.severity === level)) || null,
    hasOpenAlerts: openItems.length > 0,
  };
}

function buildDecisionSummary(item) {
  const approvalSteps = item.approvalSteps || [];
  const coordinatorDecision = approvalSteps.find((step) => step.stepType === 'COORDINATOR_REVIEW') || null;
  const financeDecision = approvalSteps.find((step) => step.stepType === 'FINANCE_REVIEW') || null;
  const latestDecision = approvalSteps[0] || null;
  return {
    latestDecisionSummary: latestDecision ? { stepType: latestDecision.stepType, action: latestDecision.action, note: latestDecision.comment || null, actorUser: latestDecision.actorUser || null, actedAt: latestDecision.actedAt } : null,
    latestCoordinatorDecision: coordinatorDecision ? { action: coordinatorDecision.action, note: coordinatorDecision.comment || null, actorUser: coordinatorDecision.actorUser || null, actedAt: coordinatorDecision.actedAt } : null,
    latestFinanceDecision: financeDecision ? { action: financeDecision.action, note: financeDecision.comment || null, actorUser: financeDecision.actorUser || null, actedAt: financeDecision.actedAt } : null,
  };
}

function enrichPaymentRequest(item) {
  const nextAvailableActions = getPaymentRequestNextAvailableActions(item);
  const availableActions = nextAvailableActions.filter((action) => action.enabled);
  const reconciliationSummary = buildPaymentReconciliationSummary(item);
  const alerts = item.alerts || [];
  return {
    ...item,
    ...buildDecisionSummary(item),
    nextAvailableActions,
    availableActions,
    availableActionKeys: availableActions.map((action) => action.action),
    hasEnabledActions: availableActions.length > 0,
    reconciliationSummary,
    reconciliationFlags: buildPaymentReconciliationFlags(item, reconciliationSummary),
    alertSummary: buildPaymentAlertSummary(alerts),
  };
}

module.exports = {
  prisma,
  PAYMENT_REQUEST_ACTION_RULES,
  paymentInvoiceSelect,
  paymentAttachmentSelect,
  serializePaymentAttachment,
  paymentDisbursementSelect,
  paymentRequestLineSelect,
  paymentAlertSelect,
  paymentRequestSelect,
  toNumberOrNull,
  toPlainNumber,
  getPaymentRequestNextAvailableActions,
  buildPaymentReconciliationSummary,
  buildPaymentReconciliationFlags,
  syncPaymentRequestAlerts,
  enrichPaymentRequest,
};
