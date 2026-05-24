const { prisma, PAYMENT_REQUEST_ACTION_RULES, paymentRequestSelect, serializePaymentAttachment, enrichPaymentRequest, syncPaymentRequestAlerts } = require('../lib');
const { createPaymentProofAttachment } = require('./attachments');
const { updatePaymentRequestDisbursement } = require('./disbursements');

async function transitionPaymentRequest({ organizationId, paymentRequestId, action, actorUserId, reason, approvedAmount, paidAt, transactionReference, paymentProofAttachmentId, notes, payload }) {
  const resolvedReason = reason ?? payload?.reason ?? payload?.note;
  const resolvedApprovedAmount = approvedAmount ?? payload?.approvedAmount;
  const resolvedPaidAt = paidAt ?? payload?.paidAt;
  const resolvedTransactionReference = transactionReference ?? payload?.transactionReference;
  const resolvedPaymentProofAttachmentId = paymentProofAttachmentId ?? payload?.paymentProofAttachmentId;
  const resolvedNotes = notes ?? payload?.notes;
  const decisionMetadata = { decisionCode: payload?.decisionCode || null, decisionCategory: payload?.decisionCategory || null, note: payload?.note || null, requiresFollowUp: payload?.requiresFollowUp ?? null, followUpType: payload?.followUpType || null };
  const item = await prisma.paymentRequest.findFirst({ where: { id: paymentRequestId, organizationId }, select: { id: true, bookingJobId: true, inspectorId: true, assignmentId: true, requestNo: true, requestStatus: true, totalRequestedAmount: true, totalApprovedAmount: true, paymentMethod: true, currencyClaim: true, remarks: true } });
  if (!item) { const err = new Error('Payment request not found'); err.code = 'PAYMENT_REQUEST_NOT_FOUND'; throw err; }
  const rule = PAYMENT_REQUEST_ACTION_RULES[action];
  if (!rule) { const err = new Error('Invalid payment request action'); err.code = 'PAYMENT_REQUEST_INVALID_ACTION'; throw err; }
  if (!rule.from.includes(item.requestStatus)) { const err = new Error(`Action ${action} is not allowed when requestStatus=${item.requestStatus}.`); err.code = 'PAYMENT_REQUEST_INVALID_STATE'; throw err; }
  return prisma.$transaction(async (tx) => {
    const updated = await tx.paymentRequest.update({ where: { id: paymentRequestId }, data: { requestStatus: rule.to, ...Object.fromEntries(Object.entries(rule.applyFields({ reason: resolvedReason, approvedAmount: resolvedApprovedAmount, paidAt: resolvedPaidAt })).filter(([, value]) => value !== undefined)) }, select: paymentRequestSelect() });
    if (action === 'mark-paid') {
      await tx.paymentDisbursement.create({ data: { organizationId, paymentRequestId: item.id, paymentMethod: updated.paymentMethod, paidAmount: resolvedApprovedAmount ?? updated.totalApprovedAmount ?? item.totalApprovedAmount ?? item.totalRequestedAmount, currency: updated.currencyClaim, paidAt: resolvedPaidAt || updated.paidAt || new Date(), transactionReference: resolvedTransactionReference || null, paidByUserId: actorUserId || null, paymentProofAttachmentId: resolvedPaymentProofAttachmentId || null, notes: resolvedNotes || resolvedReason || null } });
    }
    await tx.paymentApprovalStep.create({ data: { organizationId, paymentRequestId: item.id, stepType: rule.stepType, action: rule.approvalAction, actorUserId: actorUserId || null, comment: resolvedReason || decisionMetadata.note || null, fromStatus: item.requestStatus, toStatus: rule.to } });
    await tx.activityLog.create({ data: { organizationId, entityType: 'PAYMENT_REQUEST', entityId: item.id, action: `PAYMENT_REQUEST_ACTION_${action.replace(/-/g, '_').toUpperCase()}`, actorUserId: actorUserId || null, oldDataJson: { requestStatus: item.requestStatus, totalApprovedAmount: item.totalApprovedAmount, remarks: item.remarks }, newDataJson: { requestStatus: updated.requestStatus, totalApprovedAmount: updated.totalApprovedAmount, remarks: updated.remarks }, metadataJson: { action, reason: resolvedReason || null, approvedAmount: resolvedApprovedAmount ?? null, paidAt: resolvedPaidAt || null, transactionReference: resolvedTransactionReference || null, paymentProofAttachmentId: resolvedPaymentProofAttachmentId || null, notes: resolvedNotes || null, decisionMetadata, bookingJobId: item.bookingJobId, inspectorId: item.inspectorId, assignmentId: item.assignmentId } } });
    const refreshed = await tx.paymentRequest.findFirst({ where: { id: paymentRequestId, organizationId }, select: paymentRequestSelect() });
    const enriched = enrichPaymentRequest({ ...refreshed, attachments: refreshed.attachments.map(serializePaymentAttachment) });
    await syncPaymentRequestAlerts(tx, organizationId, enriched);
    const reloaded = await tx.paymentRequest.findFirst({ where: { id: paymentRequestId, organizationId }, select: paymentRequestSelect() });
    return enrichPaymentRequest({ ...reloaded, attachments: reloaded.attachments.map(serializePaymentAttachment) });
  });
}

async function attachProofFromQueue({ organizationId, paymentRequestId, disbursementId, attachmentPayload, actorUserId, notes }) {
  const proofAttachment = await createPaymentProofAttachment({ organizationId, paymentRequestId, payload: attachmentPayload, actorUserId });
  let targetDisbursementId = disbursementId || null;
  if (!targetDisbursementId) {
    const latestDisbursement = await prisma.paymentDisbursement.findFirst({ where: { organizationId, paymentRequestId }, orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }], select: { id: true } });
    targetDisbursementId = latestDisbursement?.id || null;
  }
  if (!targetDisbursementId) { const err = new Error('No disbursement found to attach proof.'); err.code = 'PAYMENT_DISBURSEMENT_NOT_FOUND'; throw err; }
  await updatePaymentRequestDisbursement({ organizationId, paymentDisbursementId: targetDisbursementId, actorUserId, payload: { paymentProofAttachmentId: proofAttachment.id, notes: notes || undefined } });
  await prisma.activityLog.create({ data: { organizationId, entityType: 'PAYMENT_REQUEST', entityId: paymentRequestId, action: 'PAYMENT_REQUEST_ATTACH_PROOF_FROM_QUEUE', actorUserId: actorUserId || null, metadataJson: { paymentRequestId, paymentDisbursementId: targetDisbursementId, paymentProofAttachmentId: proofAttachment.id, notes: notes || null } } });
  const refreshed = await prisma.paymentRequest.findFirst({ where: { id: paymentRequestId, organizationId }, select: paymentRequestSelect() });
  return enrichPaymentRequest({ ...refreshed, attachments: refreshed.attachments.map(serializePaymentAttachment) });
}

module.exports = { transitionPaymentRequest, attachProofFromQueue };
