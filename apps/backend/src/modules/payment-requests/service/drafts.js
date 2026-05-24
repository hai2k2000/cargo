const { prisma, paymentRequestSelect, serializePaymentAttachment, enrichPaymentRequest, syncPaymentRequestAlerts } = require('../lib');
const { syncPaymentRequestCostRecords, ensurePaymentRequestEditable } = require('./lines');

async function generateRequestNo(tx, organizationId) {
  const count = await tx.paymentRequest.count({ where: { organizationId } });
  return `PR-${String(count + 1).padStart(4, '0')}`;
}

async function ensureRefs({ organizationId, bookingJobId, inspectorId, assignmentId }) {
  const [booking, inspector, assignment] = await Promise.all([
    prisma.bookingJob.findFirst({ where: { id: bookingJobId, organizationId }, select: { id: true } }),
    prisma.inspector.findFirst({ where: { id: inspectorId, organizationId }, select: { id: true } }),
    assignmentId ? prisma.inspectionAssignment.findFirst({ where: { id: assignmentId, organizationId }, select: { id: true, bookingJobId: true, inspectorId: true } }) : Promise.resolve(null),
  ]);
  if (!booking) { const err = new Error('Booking job not found'); err.code = 'BOOKING_JOB_NOT_FOUND'; throw err; }
  if (!inspector) { const err = new Error('Inspector not found'); err.code = 'INSPECTOR_NOT_FOUND'; throw err; }
  if (assignmentId && !assignment) { const err = new Error('Assignment not found'); err.code = 'ASSIGNMENT_NOT_FOUND'; throw err; }
  if (assignment && assignment.bookingJobId !== bookingJobId) { const err = new Error('Assignment does not belong to booking job'); err.code = 'ASSIGNMENT_BOOKING_MISMATCH'; throw err; }
  if (assignment && assignment.inspectorId !== inspectorId) { const err = new Error('Assignment does not belong to inspector'); err.code = 'ASSIGNMENT_INSPECTOR_MISMATCH'; throw err; }
}

async function createPaymentRequestDraft({ organizationId, submittedByUserId, payload }) {
  await ensureRefs({ organizationId, bookingJobId: payload.bookingJobId, inspectorId: payload.inspectorId, assignmentId: payload.assignmentId || null });
  return prisma.$transaction(async (tx) => {
    const requestNo = payload.requestNo || await generateRequestNo(tx, organizationId);
    const item = await tx.paymentRequest.create({ data: { organizationId, bookingJobId: payload.bookingJobId, inspectorId: payload.inspectorId, assignmentId: payload.assignmentId || null, requestNo, submittedByUserId: submittedByUserId || null, sourceChannel: payload.sourceChannel || 'MANUAL_ADMIN_ENTRY', paymentMethod: payload.paymentMethod || 'BANK_TRANSFER', currencyClaim: payload.currencyClaim || 'USD', requestStatus: 'DRAFT', totalRequestedAmount: 0, totalApprovedAmount: payload.totalApprovedAmount ?? null, invoiceDate: payload.invoiceDate || null, invoiceNumber: payload.invoiceNumber || null, paypalFeePercent: payload.paypalFeePercent ?? null, bankTransferFeePercent: payload.bankTransferFeePercent ?? null, remarks: payload.remarks || null }, select: paymentRequestSelect() });
    await tx.activityLog.create({ data: { organizationId, entityType: 'PAYMENT_REQUEST', entityId: item.id, action: 'PAYMENT_REQUEST_CREATED', actorUserId: submittedByUserId || null, oldDataJson: null, newDataJson: { requestStatus: item.requestStatus, requestNo: item.requestNo, bookingJobId: item.bookingJobId, inspectorId: item.inspectorId, assignmentId: item.assignmentId, totalRequestedAmount: item.totalRequestedAmount, totalApprovedAmount: item.totalApprovedAmount, paymentMethod: item.paymentMethod, currencyClaim: item.currencyClaim }, metadataJson: { submittedByUserId: submittedByUserId || null, sourceChannel: item.sourceChannel } } });
    const enriched = enrichPaymentRequest(item);
    await syncPaymentRequestAlerts(tx, organizationId, enriched);
    await syncPaymentRequestCostRecords(tx, organizationId, item.id);
    return enriched;
  });
}

async function updatePaymentRequestDraft({ organizationId, paymentRequestId, actorUserId, payload }) {
  const existing = await prisma.paymentRequest.findFirst({ where: { id: paymentRequestId, organizationId }, select: { id: true, bookingJobId: true, inspectorId: true, assignmentId: true, requestNo: true, requestStatus: true, sourceChannel: true, paymentMethod: true, currencyClaim: true, totalRequestedAmount: true, totalApprovedAmount: true, invoiceDate: true, invoiceNumber: true, paypalFeePercent: true, bankTransferFeePercent: true, remarks: true } });
  if (!existing) { const err = new Error('Payment request not found'); err.code = 'PAYMENT_REQUEST_NOT_FOUND'; throw err; }
  await ensurePaymentRequestEditable({ organizationId, paymentRequestId });
  const nextBookingJobId = payload.bookingJobId !== undefined ? payload.bookingJobId : existing.bookingJobId;
  const nextInspectorId = payload.inspectorId !== undefined ? payload.inspectorId : existing.inspectorId;
  const nextAssignmentId = payload.assignmentId !== undefined ? (payload.assignmentId || null) : existing.assignmentId;
  await ensureRefs({ organizationId, bookingJobId: nextBookingJobId, inspectorId: nextInspectorId, assignmentId: nextAssignmentId });
  return prisma.$transaction(async (tx) => {
    const updated = await tx.paymentRequest.update({ where: { id: paymentRequestId }, data: { ...(payload.bookingJobId !== undefined ? { bookingJobId: payload.bookingJobId } : {}), ...(payload.inspectorId !== undefined ? { inspectorId: payload.inspectorId } : {}), ...(payload.assignmentId !== undefined ? { assignmentId: payload.assignmentId || null } : {}), ...(payload.requestNo !== undefined ? { requestNo: payload.requestNo } : {}), ...(payload.sourceChannel !== undefined ? { sourceChannel: payload.sourceChannel } : {}), ...(payload.paymentMethod !== undefined ? { paymentMethod: payload.paymentMethod } : {}), ...(payload.currencyClaim !== undefined ? { currencyClaim: payload.currencyClaim } : {}), ...(payload.totalApprovedAmount !== undefined ? { totalApprovedAmount: payload.totalApprovedAmount ?? null } : {}), ...(payload.invoiceDate !== undefined ? { invoiceDate: payload.invoiceDate || null } : {}), ...(payload.invoiceNumber !== undefined ? { invoiceNumber: payload.invoiceNumber || null } : {}), ...(payload.paypalFeePercent !== undefined ? { paypalFeePercent: payload.paypalFeePercent ?? null } : {}), ...(payload.bankTransferFeePercent !== undefined ? { bankTransferFeePercent: payload.bankTransferFeePercent ?? null } : {}), ...(payload.remarks !== undefined ? { remarks: payload.remarks || null } : {}) }, select: paymentRequestSelect() });
    await tx.activityLog.create({ data: { organizationId, entityType: 'PAYMENT_REQUEST', entityId: existing.id, action: 'PAYMENT_REQUEST_UPDATED', actorUserId: actorUserId || null, oldDataJson: { bookingJobId: existing.bookingJobId, inspectorId: existing.inspectorId, assignmentId: existing.assignmentId, requestNo: existing.requestNo, requestStatus: existing.requestStatus, sourceChannel: existing.sourceChannel, paymentMethod: existing.paymentMethod, currencyClaim: existing.currencyClaim, totalRequestedAmount: existing.totalRequestedAmount, totalApprovedAmount: existing.totalApprovedAmount, invoiceDate: existing.invoiceDate, invoiceNumber: existing.invoiceNumber, paypalFeePercent: existing.paypalFeePercent, bankTransferFeePercent: existing.bankTransferFeePercent, remarks: existing.remarks }, newDataJson: { bookingJobId: updated.bookingJobId, inspectorId: updated.inspectorId, assignmentId: updated.assignmentId, requestNo: updated.requestNo, requestStatus: updated.requestStatus, sourceChannel: updated.sourceChannel, paymentMethod: updated.paymentMethod, currencyClaim: updated.currencyClaim, totalRequestedAmount: updated.totalRequestedAmount, totalApprovedAmount: updated.totalApprovedAmount, invoiceDate: updated.invoiceDate, invoiceNumber: updated.invoiceNumber, paypalFeePercent: updated.paypalFeePercent, bankTransferFeePercent: updated.bankTransferFeePercent, remarks: updated.remarks }, metadataJson: { actorUserId: actorUserId || null, updatedFields: Object.keys(payload || {}) } } });
    const enriched = enrichPaymentRequest({ ...updated, attachments: updated.attachments.map(serializePaymentAttachment) });
    await syncPaymentRequestAlerts(tx, organizationId, enriched);
    const reloaded = await tx.paymentRequest.findFirst({ where: { id: paymentRequestId, organizationId }, select: paymentRequestSelect() });
    return enrichPaymentRequest({ ...reloaded, attachments: reloaded.attachments.map(serializePaymentAttachment) });
  });
}

module.exports = { createPaymentRequestDraft, updatePaymentRequestDraft };
