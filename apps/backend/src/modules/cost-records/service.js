const { prisma } = require('../../lib/prisma');

function costRecordSelect() {
  return {
    id: true,
    organizationId: true,
    bookingJobId: true,
    assignmentId: true,
    paymentRequestId: true,
    costType: true,
    currency: true,
    amount: true,
    exchangeRate: true,
    amountUsd: true,
    amountRmb: true,
    calculationMethod: true,
    sourceType: true,
    remarks: true,
    createdByUserId: true,
    createdByUser: { select: { id: true, fullName: true, email: true } },
    assignment: { select: { id: true, roleType: true, assignmentStatus: true } },
    paymentRequest: { select: { id: true, requestNo: true, requestStatus: true } },
    createdAt: true,
    updatedAt: true,
  };
}

function bookingCostSummarySelect() {
  return {
    bookingJobId: true,
    organizationId: true,
    baseCostUsd: true,
    feeCostUsd: true,
    transportCostUsd: true,
    otherCostUsd: true,
    otCostUsd: true,
    totalCostUsd: true,
    totalCostRmb: true,
    totalClaimUsd: true,
    updatedAt: true,
  };
}

function toPlainNumber(value) {
  if (value === undefined || value === null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function mapCostTypeToSummaryBucket(costType) {
  if (costType === 'INSPECTION_FEE') return 'baseCostUsd';
  if (costType === 'TRANSPORT_FEE') return 'transportCostUsd';
  if (costType === 'OT_FEE') return 'otCostUsd';
  if (['PAYPAL_FEE', 'BANK_TRANSFER_FEE'].includes(costType)) return 'feeCostUsd';
  return 'otherCostUsd';
}

function enrichCostRecord(item) {
  return {
    ...item,
    amount: toPlainNumber(item.amount),
    exchangeRate: toPlainNumber(item.exchangeRate),
    amountUsd: toPlainNumber(item.amountUsd),
    amountRmb: toPlainNumber(item.amountRmb),
  };
}

function buildCostStatus(summary) {
  const totalCostUsd = toPlainNumber(summary?.totalCostUsd) ?? 0;
  const feeCostUsd = toPlainNumber(summary?.feeCostUsd) ?? 0;
  if (totalCostUsd <= 0) return 'NOT_STARTED';
  if (feeCostUsd > 0) return 'REVIEWING';
  if (totalCostUsd > 0) return 'READY';
  return 'PARTIAL';
}

function buildBookingCostAnomalyFlags({ summary, paymentRequests, hasAssignments, hasCostRecords }) {
  const flags = [];
  const totalCostUsd = toPlainNumber(summary?.totalCostUsd) ?? 0;
  const totalApprovedUsd = (paymentRequests || []).reduce((sum, row) => sum + (toPlainNumber(row.totalApprovedAmount) ?? 0), 0);
  const totalRequestedUsd = (paymentRequests || []).reduce((sum, row) => sum + (toPlainNumber(row.totalRequestedAmount) ?? 0), 0);
  const feeCostUsd = toPlainNumber(summary?.feeCostUsd) ?? 0;

  if (hasAssignments && !hasCostRecords) {
    flags.push({ code: 'MISSING_COST_RECORDS', severity: 'HIGH', message: 'Booking has assignments but no cost records yet.' });
  }
  if (totalApprovedUsd > 0 && totalCostUsd > totalApprovedUsd) {
    flags.push({ code: 'COST_EXCEEDS_APPROVED_PAYMENT', severity: 'HIGH', message: 'Total cost is greater than approved payment amount.' });
  }
  if (totalRequestedUsd > 0 && totalCostUsd > totalRequestedUsd) {
    flags.push({ code: 'COST_EXCEEDS_REQUESTED_PAYMENT', severity: 'MEDIUM', message: 'Total cost is greater than requested payment amount.' });
  }
  if (totalCostUsd > 0 && feeCostUsd > 0 && (feeCostUsd / totalCostUsd) > 0.2) {
    flags.push({ code: 'HIGH_FEE_RATIO', severity: 'MEDIUM', message: 'Fee cost is more than 20% of total cost.' });
  }

  return flags;
}

async function syncBookingCostAlerts(tx, organizationId, bookingJobId, flags) {
  const mapping = {
    MISSING_COST_RECORDS: { alertType: 'HIGH_COST', severity: 'HIGH', title: 'Booking is missing cost records' },
    COST_EXCEEDS_APPROVED_PAYMENT: { alertType: 'DATA_MISMATCH', severity: 'HIGH', title: 'Booking cost exceeds approved payment' },
    COST_EXCEEDS_REQUESTED_PAYMENT: { alertType: 'DATA_MISMATCH', severity: 'MEDIUM', title: 'Booking cost exceeds requested payment' },
    HIGH_FEE_RATIO: { alertType: 'HIGH_FEE', severity: 'MEDIUM', title: 'Booking has unusually high fee ratio' },
  };
  const active = new Map((flags || []).map((flag) => [flag.code, flag]));
  const existing = await tx.alert.findMany({
    where: { organizationId, bookingJobId, detectedBy: 'SYSTEM', status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
    select: { id: true, title: true },
  });

  for (const [code, spec] of Object.entries(mapping)) {
    const found = existing.find((row) => row.title === spec.title);
    const activeFlag = active.get(code);
    if (activeFlag && !found) {
      await tx.alert.create({
        data: { organizationId, bookingJobId, alertType: spec.alertType, severity: spec.severity, title: spec.title, description: activeFlag.message, status: 'OPEN', detectedBy: 'SYSTEM' },
      });
    }
    if (!activeFlag && found) {
      await tx.alert.update({ where: { id: found.id }, data: { status: 'RESOLVED', resolvedAt: new Date() } });
    }
  }
}

function enrichBookingCostSummary(item) {
  return {
    ...item,
    baseCostUsd: toPlainNumber(item.baseCostUsd) ?? 0,
    feeCostUsd: toPlainNumber(item.feeCostUsd) ?? 0,
    transportCostUsd: toPlainNumber(item.transportCostUsd) ?? 0,
    otherCostUsd: toPlainNumber(item.otherCostUsd) ?? 0,
    otCostUsd: toPlainNumber(item.otCostUsd) ?? 0,
    totalCostUsd: toPlainNumber(item.totalCostUsd) ?? 0,
    totalCostRmb: toPlainNumber(item.totalCostRmb) ?? 0,
    totalClaimUsd: toPlainNumber(item.totalClaimUsd) ?? 0,
  };
}

function normalizeCostRecordPayload(payload, { partial = false } = {}) {
  const amount = payload.amount !== undefined ? toPlainNumber(payload.amount) : undefined;
  const exchangeRate = payload.exchangeRate !== undefined ? toPlainNumber(payload.exchangeRate) : undefined;
  const amountUsd = payload.amountUsd !== undefined ? toPlainNumber(payload.amountUsd) : undefined;
  const amountRmb = payload.amountRmb !== undefined ? toPlainNumber(payload.amountRmb) : undefined;

  if (!partial) {
    for (const field of ['costType', 'currency', 'amount']) {
      if (payload[field] === undefined || payload[field] === null || payload[field] === '') {
        const err = new Error(`${field} is required.`);
        err.code = 'VALIDATION_ERROR';
        throw err;
      }
    }
  }

  if (payload.amount !== undefined && (amount === null || amount < 0)) {
    const err = new Error('amount must be a non-negative number.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  if (payload.exchangeRate !== undefined && exchangeRate !== null && exchangeRate <= 0) {
    const err = new Error('exchangeRate must be greater than 0 when provided.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  if (payload.amountUsd !== undefined && amountUsd !== null && amountUsd < 0) {
    const err = new Error('amountUsd must be a non-negative number when provided.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  if (payload.amountRmb !== undefined && amountRmb !== null && amountRmb < 0) {
    const err = new Error('amountRmb must be a non-negative number when provided.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  return {
    ...(payload.costType !== undefined ? { costType: payload.costType } : {}),
    ...(payload.currency !== undefined ? { currency: payload.currency } : {}),
    ...(payload.amount !== undefined ? { amount } : {}),
    ...(payload.exchangeRate !== undefined ? { exchangeRate } : {}),
    ...(payload.amountUsd !== undefined ? { amountUsd } : {}),
    ...(payload.amountRmb !== undefined ? { amountRmb } : {}),
    ...(payload.calculationMethod !== undefined ? { calculationMethod: payload.calculationMethod } : (partial ? {} : { calculationMethod: 'MANUAL' })),
    ...(payload.sourceType !== undefined ? { sourceType: payload.sourceType } : (partial ? {} : { sourceType: 'MANUAL' })),
    ...(payload.assignmentId !== undefined ? { assignmentId: payload.assignmentId || null } : {}),
    ...(payload.paymentRequestId !== undefined ? { paymentRequestId: payload.paymentRequestId || null } : {}),
    ...(payload.remarks !== undefined ? { remarks: payload.remarks || null } : {}),
  };
}

async function ensureCostRecordRefs({ organizationId, bookingJobId, assignmentId, paymentRequestId }) {
  const [booking, assignment, paymentRequest] = await Promise.all([
    prisma.bookingJob.findFirst({ where: { id: bookingJobId, organizationId }, select: { id: true } }),
    assignmentId ? prisma.inspectionAssignment.findFirst({ where: { id: assignmentId, organizationId }, select: { id: true, bookingJobId: true } }) : Promise.resolve(null),
    paymentRequestId ? prisma.paymentRequest.findFirst({ where: { id: paymentRequestId, organizationId }, select: { id: true, bookingJobId: true } }) : Promise.resolve(null),
  ]);

  if (!booking) {
    const err = new Error('Booking job not found');
    err.code = 'BOOKING_JOB_NOT_FOUND';
    throw err;
  }
  if (assignmentId && !assignment) {
    const err = new Error('Assignment not found');
    err.code = 'ASSIGNMENT_NOT_FOUND';
    throw err;
  }
  if (paymentRequestId && !paymentRequest) {
    const err = new Error('Payment request not found');
    err.code = 'PAYMENT_REQUEST_NOT_FOUND';
    throw err;
  }
  if (assignment && assignment.bookingJobId !== bookingJobId) {
    const err = new Error('Assignment does not belong to booking job');
    err.code = 'ASSIGNMENT_BOOKING_MISMATCH';
    throw err;
  }
  if (paymentRequest && paymentRequest.bookingJobId !== bookingJobId) {
    const err = new Error('Payment request does not belong to booking job');
    err.code = 'PAYMENT_REQUEST_BOOKING_MISMATCH';
    throw err;
  }
}

async function recomputeBookingCostSummary(tx, organizationId, bookingJobId) {
  const rows = await tx.costRecord.findMany({ where: { organizationId, bookingJobId }, select: { costType: true, amountUsd: true, amountRmb: true } });
  const summary = {
    baseCostUsd: 0,
    feeCostUsd: 0,
    transportCostUsd: 0,
    otherCostUsd: 0,
    otCostUsd: 0,
    totalCostUsd: 0,
    totalCostRmb: 0,
    totalClaimUsd: 0,
  };

  for (const row of rows) {
    const amountUsd = toPlainNumber(row.amountUsd) ?? 0;
    const amountRmb = toPlainNumber(row.amountRmb) ?? 0;
    const bucket = mapCostTypeToSummaryBucket(row.costType);
    summary[bucket] = Number((summary[bucket] + amountUsd).toFixed(2));
    summary.totalCostUsd = Number((summary.totalCostUsd + amountUsd).toFixed(2));
    summary.totalCostRmb = Number((summary.totalCostRmb + amountRmb).toFixed(2));
  }

  summary.totalClaimUsd = summary.totalCostUsd;

  const result = await tx.bookingCostSummary.upsert({
    where: { bookingJobId },
    create: { organizationId, bookingJobId, ...summary },
    update: summary,
    select: bookingCostSummarySelect(),
  });

  const paymentRequests = await tx.paymentRequest.findMany({ where: { organizationId, bookingJobId }, select: { totalRequestedAmount: true, totalApprovedAmount: true } });
  const assignmentCount = await tx.inspectionAssignment.count({ where: { organizationId, bookingJobId } });
  const anomalyFlags = buildBookingCostAnomalyFlags({ summary, paymentRequests, hasAssignments: assignmentCount > 0, hasCostRecords: rows.length > 0 });

  await tx.bookingJob.update({
    where: { id: bookingJobId },
    data: {
      totalCostUsd: summary.totalCostUsd,
      totalCostRmb: summary.totalCostRmb,
      totalCostClaimUsd: summary.totalClaimUsd,
      costStatus: buildCostStatus(summary),
    },
  });

  await syncBookingCostAlerts(tx, organizationId, bookingJobId, anomalyFlags);

  return { ...enrichBookingCostSummary(result), anomalyFlags, derivedCostStatus: buildCostStatus(summary) };
}

async function listCostRecords({ organizationId, bookingJobId, assignmentId, paymentRequestId, costType, page, pageSize, skip }) {
  const where = {
    organizationId,
    ...(bookingJobId ? { bookingJobId } : {}),
    ...(assignmentId ? { assignmentId } : {}),
    ...(paymentRequestId ? { paymentRequestId } : {}),
    ...(costType ? { costType } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.costRecord.count({ where }),
    prisma.costRecord.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize, select: costRecordSelect() }),
  ]);

  return {
    items: items.map(enrichCostRecord),
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(Math.ceil(total / pageSize), 1),
    },
  };
}

async function createCostRecord({ organizationId, actorUserId, payload }) {
  await ensureCostRecordRefs({ organizationId, bookingJobId: payload.bookingJobId, assignmentId: payload.assignmentId || null, paymentRequestId: payload.paymentRequestId || null });

  return prisma.$transaction(async (tx) => {
    const record = await tx.costRecord.create({
      data: {
        organizationId,
        bookingJobId: payload.bookingJobId,
        createdByUserId: actorUserId || null,
        ...normalizeCostRecordPayload(payload),
      },
      select: costRecordSelect(),
    });

    const summary = await recomputeBookingCostSummary(tx, organizationId, payload.bookingJobId);

    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'BOOKING_JOB',
        entityId: payload.bookingJobId,
        action: 'COST_RECORD_CREATED',
        actorUserId: actorUserId || null,
        oldDataJson: null,
        newDataJson: record,
        metadataJson: { costRecordId: record.id, bookingJobId: payload.bookingJobId, summary },
      },
    });

    return { record: enrichCostRecord(record), bookingCostSummary: summary };
  });
}

async function updateCostRecord({ organizationId, costRecordId, actorUserId, payload }) {
  const existing = await prisma.costRecord.findFirst({ where: { id: costRecordId, organizationId }, select: costRecordSelect() });
  if (!existing) {
    const err = new Error('Cost record not found');
    err.code = 'COST_RECORD_NOT_FOUND';
    throw err;
  }

  const nextAssignmentId = payload.assignmentId !== undefined ? payload.assignmentId || null : existing.assignmentId;
  const nextPaymentRequestId = payload.paymentRequestId !== undefined ? payload.paymentRequestId || null : existing.paymentRequestId;
  await ensureCostRecordRefs({ organizationId, bookingJobId: existing.bookingJobId, assignmentId: nextAssignmentId, paymentRequestId: nextPaymentRequestId });

  return prisma.$transaction(async (tx) => {
    const updated = await tx.costRecord.update({
      where: { id: costRecordId },
      data: normalizeCostRecordPayload(payload, { partial: true }),
      select: costRecordSelect(),
    });

    const summary = await recomputeBookingCostSummary(tx, organizationId, existing.bookingJobId);

    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'BOOKING_JOB',
        entityId: existing.bookingJobId,
        action: 'COST_RECORD_UPDATED',
        actorUserId: actorUserId || null,
        oldDataJson: existing,
        newDataJson: updated,
        metadataJson: { costRecordId: updated.id, bookingJobId: existing.bookingJobId, updatedFields: Object.keys(payload || {}), summary },
      },
    });

    return { record: enrichCostRecord(updated), bookingCostSummary: summary };
  });
}

async function deleteCostRecord({ organizationId, costRecordId, actorUserId }) {
  const existing = await prisma.costRecord.findFirst({ where: { id: costRecordId, organizationId }, select: costRecordSelect() });
  if (!existing) {
    const err = new Error('Cost record not found');
    err.code = 'COST_RECORD_NOT_FOUND';
    throw err;
  }

  return prisma.$transaction(async (tx) => {
    await tx.costRecord.delete({ where: { id: costRecordId } });
    const summary = await recomputeBookingCostSummary(tx, organizationId, existing.bookingJobId);

    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'BOOKING_JOB',
        entityId: existing.bookingJobId,
        action: 'COST_RECORD_DELETED',
        actorUserId: actorUserId || null,
        oldDataJson: existing,
        newDataJson: null,
        metadataJson: { costRecordId: existing.id, bookingJobId: existing.bookingJobId, summary },
      },
    });

    return { id: existing.id, deleted: true, bookingCostSummary: summary };
  });
}

async function getBookingCostSummary({ organizationId, bookingJobId }) {
  const booking = await prisma.bookingJob.findFirst({ where: { id: bookingJobId, organizationId }, select: { id: true } });
  if (!booking) {
    const err = new Error('Booking job not found');
    err.code = 'BOOKING_JOB_NOT_FOUND';
    throw err;
  }

  const summary = await prisma.bookingCostSummary.findUnique({ where: { bookingJobId }, select: bookingCostSummarySelect() });
  if (summary) {
    const paymentRequests = await prisma.paymentRequest.findMany({ where: { organizationId, bookingJobId }, select: { totalRequestedAmount: true, totalApprovedAmount: true } });
    const assignmentCount = await prisma.inspectionAssignment.count({ where: { organizationId, bookingJobId } });
    const costRecordCount = await prisma.costRecord.count({ where: { organizationId, bookingJobId } });
    return {
      ...enrichBookingCostSummary(summary),
      anomalyFlags: buildBookingCostAnomalyFlags({ summary, paymentRequests, hasAssignments: assignmentCount > 0, hasCostRecords: costRecordCount > 0 }),
      derivedCostStatus: buildCostStatus(summary),
    };
  }

  return {
    bookingJobId,
    organizationId,
    baseCostUsd: 0,
    feeCostUsd: 0,
    transportCostUsd: 0,
    otherCostUsd: 0,
    otCostUsd: 0,
    totalCostUsd: 0,
    totalCostRmb: 0,
    totalClaimUsd: 0,
    updatedAt: null,
    anomalyFlags: [],
    derivedCostStatus: 'NOT_STARTED',
  };
}

module.exports = {
  listCostRecords,
  createCostRecord,
  updateCostRecord,
  deleteCostRecord,
  getBookingCostSummary,
};
