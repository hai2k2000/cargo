const { ok, created, error } = require('../../lib/http');
const { parseRequestUrl, getPagination, readJsonBody } = require('../../lib/request');
const { ACTION_CONTRACT_VERSION } = require('../../contracts/actions');
const {
  listPaymentRequests,
  getPaymentRequestDetail,
  createPaymentRequestDraft,
  updatePaymentRequestDraft,
  listPaymentRequestLines,
  createPaymentRequestLine,
  updatePaymentRequestLine,
  deletePaymentRequestLine,
  listPaymentRequestInvoices,
  createPaymentRequestInvoice,
  updatePaymentRequestInvoice,
  deletePaymentRequestInvoice,
  listPaymentRequestAttachments,
  createPaymentRequestAttachment,
  updatePaymentRequestAttachment,
  deletePaymentRequestAttachment,
  listPaymentRequestDisbursements,
  createPaymentRequestDisbursement,
  updatePaymentRequestDisbursement,
  createPaymentProofAttachment,
  attachProofFromQueue,
  transitionPaymentRequest,
} = require('./service');
const {
  getUserId,
  requireOrganizationId,
  validateCreatePayload,
  getBlockedPaymentRequestPatchFields,
} = require('./controller-lib');
const { requirePermission } = require('../../lib/permissions');

async function handlePaymentRequests(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listPaymentRequests({
      organizationId,
      bookingJobId: url.searchParams.get('bookingJobId') || undefined,
      inspectorId: url.searchParams.get('inspectorId') || undefined,
      requestStatus: url.searchParams.get('requestStatus') || undefined,
      ...pagination,
    });
    return ok(res, result.items, { ...result.meta, contractVersion: ACTION_CONTRACT_VERSION });
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    const payload = await readJsonBody(req);
    const validationError = validateCreatePayload(payload);
    if (validationError) return error(res, 400, 'VALIDATION_ERROR', validationError);
    try {
      const item = await createPaymentRequestDraft({ organizationId, submittedByUserId: getUserId(req), payload });
      return created(res, item, { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (err.code === 'BOOKING_JOB_NOT_FOUND') return error(res, 404, 'BOOKING_JOB_NOT_FOUND', 'Booking job not found.');
      if (err.code === 'INSPECTOR_NOT_FOUND') return error(res, 404, 'INSPECTOR_NOT_FOUND', 'Inspector not found.');
      if (err.code === 'ASSIGNMENT_NOT_FOUND') return error(res, 404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found.');
      if (err.code === 'ASSIGNMENT_BOOKING_MISMATCH') return error(res, 409, 'ASSIGNMENT_BOOKING_MISMATCH', 'Assignment does not belong to booking job.');
      if (err.code === 'ASSIGNMENT_INSPECTOR_MISMATCH') return error(res, 409, 'ASSIGNMENT_INSPECTOR_MISMATCH', 'Assignment does not belong to inspector.');
      if (err.code === 'P2002') return error(res, 409, 'PAYMENT_REQUEST_DUPLICATE', 'Payment request unique constraint failed.');
      throw err;
    }
  }

  return false;
}

async function handlePaymentRequestById(req, res, paymentRequestId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    try {
      const item = await getPaymentRequestDetail({ organizationId, paymentRequestId });
      return ok(res, item, { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.');
      throw err;
    }
  }

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    const payload = await readJsonBody(req);
    const blockedFields = getBlockedPaymentRequestPatchFields(payload);
    if (blockedFields.length > 0) {
      return error(res, 400, 'PAYMENT_REQUEST_AMOUNT_DERIVED_FROM_LINES', `Use payment request lines as the source of truth for: ${blockedFields.join(', ')}.`, { blockedFields });
    }
    try {
      const item = await updatePaymentRequestDraft({ organizationId, paymentRequestId, actorUserId: getUserId(req), payload });
      return ok(res, item, { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.');
      if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.');
      if (err.code === 'BOOKING_JOB_NOT_FOUND') return error(res, 404, 'BOOKING_JOB_NOT_FOUND', 'Booking job not found.');
      if (err.code === 'INSPECTOR_NOT_FOUND') return error(res, 404, 'INSPECTOR_NOT_FOUND', 'Inspector not found.');
      if (err.code === 'ASSIGNMENT_NOT_FOUND') return error(res, 404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found.');
      if (err.code === 'ASSIGNMENT_BOOKING_MISMATCH') return error(res, 409, 'ASSIGNMENT_BOOKING_MISMATCH', 'Assignment does not belong to booking job.');
      if (err.code === 'ASSIGNMENT_INSPECTOR_MISMATCH') return error(res, 409, 'ASSIGNMENT_INSPECTOR_MISMATCH', 'Assignment does not belong to inspector.');
      if (err.code === 'P2002') return error(res, 409, 'PAYMENT_REQUEST_DUPLICATE', 'Payment request unique constraint failed.');
      throw err;
    }
  }

  return false;
}

async function handlePaymentRequestAction(req, res, paymentRequestId, action) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;
  if (req.method !== 'POST') return false;
  if (!(await requirePermission(req, res, action.startsWith('finance-') || action === 'mark-paid' ? 'PAYMENT_REVIEW_FINANCE' : 'PAYMENT_REVIEW_COORDINATOR'))) return true;
  const payload = await readJsonBody(req);
  try {
    const item = await transitionPaymentRequest({ organizationId, paymentRequestId, action, actorUserId: getUserId(req), reason: payload.reason, approvedAmount: payload.approvedAmount, paidAt: payload.paidAt, transactionReference: payload.transactionReference, paymentProofAttachmentId: payload.paymentProofAttachmentId, notes: payload.notes, payload });
    return ok(res, item, { contractVersion: ACTION_CONTRACT_VERSION });
  } catch (err) {
    if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.');
    if (err.code === 'PAYMENT_REQUEST_INVALID_ACTION') return error(res, 400, 'PAYMENT_REQUEST_INVALID_ACTION', 'Payment request action is not supported.');
    if (err.code === 'PAYMENT_REQUEST_INVALID_STATE') return error(res, 409, 'PAYMENT_REQUEST_INVALID_STATE', err.message || 'Payment request cannot transition from current state.');
    throw err;
  }
}

async function handlePaymentRequestLines(req, res, paymentRequestId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;
  if (req.method === 'GET') {
    try { return ok(res, await listPaymentRequestLines({ organizationId, paymentRequestId }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.'); throw err; }
  }
  if (req.method === 'POST') {
    const payload = await readJsonBody(req);
    if (!payload.lineType) return error(res, 400, 'VALIDATION_ERROR', 'lineType is required.');
    if (!payload.description) return error(res, 400, 'VALIDATION_ERROR', 'description is required.');
    try { return created(res, await createPaymentRequestLine({ organizationId, paymentRequestId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'VALIDATION_ERROR') return error(res, 400, 'VALIDATION_ERROR', err.message); if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.'); if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.'); throw err; }
  }
  return false;
}

async function handlePaymentRequestLineById(req, res, paymentRequestLineId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;
  if (req.method === 'PATCH') {
    const payload = await readJsonBody(req);
    try { return ok(res, await updatePaymentRequestLine({ organizationId, paymentRequestLineId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'VALIDATION_ERROR') return error(res, 400, 'VALIDATION_ERROR', err.message); if (err.code === 'PAYMENT_REQUEST_LINE_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_LINE_NOT_FOUND', 'Payment request line not found.'); if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.'); throw err; }
  }
  if (req.method === 'DELETE') {
    try { return ok(res, await deletePaymentRequestLine({ organizationId, paymentRequestLineId, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_REQUEST_LINE_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_LINE_NOT_FOUND', 'Payment request line not found.'); if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.'); throw err; }
  }
  return false;
}

async function handlePaymentRequestInvoices(req, res, paymentRequestId) {
  const organizationId = requireOrganizationId(req, res); if (!organizationId) return true;
  if (req.method === 'GET') { try { return ok(res, await listPaymentRequestInvoices({ organizationId, paymentRequestId }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.'); throw err; } }
  if (req.method === 'POST') { const payload = await readJsonBody(req); try { return created(res, await createPaymentRequestInvoice({ organizationId, paymentRequestId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.'); if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.'); throw err; } }
  return false;
}

async function handlePaymentRequestInvoiceById(req, res, paymentInvoiceId) {
  const organizationId = requireOrganizationId(req, res); if (!organizationId) return true;
  if (req.method === 'PATCH') { const payload = await readJsonBody(req); try { return ok(res, await updatePaymentRequestInvoice({ organizationId, paymentInvoiceId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_INVOICE_NOT_FOUND') return error(res, 404, 'PAYMENT_INVOICE_NOT_FOUND', 'Payment invoice not found.'); if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.'); throw err; } }
  if (req.method === 'DELETE') { try { return ok(res, await deletePaymentRequestInvoice({ organizationId, paymentInvoiceId, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_INVOICE_NOT_FOUND') return error(res, 404, 'PAYMENT_INVOICE_NOT_FOUND', 'Payment invoice not found.'); if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.'); throw err; } }
  return false;
}

async function handlePaymentRequestAttachments(req, res, paymentRequestId) {
  const organizationId = requireOrganizationId(req, res); if (!organizationId) return true;
  if (req.method === 'GET') { try { return ok(res, await listPaymentRequestAttachments({ organizationId, paymentRequestId }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.'); throw err; } }
  if (req.method === 'POST') { const payload = await readJsonBody(req); if (!payload.attachmentType) return error(res, 400, 'VALIDATION_ERROR', 'attachmentType is required.'); if (!payload.fileName) return error(res, 400, 'VALIDATION_ERROR', 'fileName is required.'); if (!payload.fileUrl) return error(res, 400, 'VALIDATION_ERROR', 'fileUrl is required.'); try { return created(res, await createPaymentRequestAttachment({ organizationId, paymentRequestId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.'); if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.'); throw err; } }
  return false;
}

async function handlePaymentRequestAttachmentById(req, res, paymentAttachmentId) {
  const organizationId = requireOrganizationId(req, res); if (!organizationId) return true;
  if (req.method === 'PATCH') { const payload = await readJsonBody(req); try { return ok(res, await updatePaymentRequestAttachment({ organizationId, paymentAttachmentId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_ATTACHMENT_NOT_FOUND') return error(res, 404, 'PAYMENT_ATTACHMENT_NOT_FOUND', 'Payment attachment not found.'); if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.'); throw err; } }
  if (req.method === 'DELETE') { try { return ok(res, await deletePaymentRequestAttachment({ organizationId, paymentAttachmentId, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_ATTACHMENT_NOT_FOUND') return error(res, 404, 'PAYMENT_ATTACHMENT_NOT_FOUND', 'Payment attachment not found.'); if (err.code === 'PAYMENT_REQUEST_IMMUTABLE_STATE') return error(res, 409, 'PAYMENT_REQUEST_IMMUTABLE_STATE', err.message || 'Payment request is not editable in current state.'); throw err; } }
  return false;
}

async function handlePaymentRequestAttachProofFromQueue(req, res, paymentRequestId) {
  const organizationId = requireOrganizationId(req, res); if (!organizationId) return true;
  if (req.method !== 'POST') return false;
  const payload = await readJsonBody(req);
  if (!payload.fileName && !payload.attachment?.fileName) return error(res, 400, 'VALIDATION_ERROR', 'fileName is required.');
  if (!payload.fileUrl && !payload.attachment?.fileUrl) return error(res, 400, 'VALIDATION_ERROR', 'fileUrl is required.');
  try {
    const item = await attachProofFromQueue({ organizationId, paymentRequestId, disbursementId: payload.paymentDisbursementId || payload.disbursementId || null, attachmentPayload: payload.attachment || payload, actorUserId: getUserId(req), notes: payload.notes });
    return ok(res, item, { contractVersion: ACTION_CONTRACT_VERSION });
  } catch (err) {
    if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.');
    if (err.code === 'PAYMENT_REQUEST_PROOF_INVALID_STATE') return error(res, 409, 'PAYMENT_REQUEST_PROOF_INVALID_STATE', err.message || 'Payment proof is not allowed in current state.');
    if (err.code === 'PAYMENT_DISBURSEMENT_NOT_FOUND') return error(res, 404, 'PAYMENT_DISBURSEMENT_NOT_FOUND', 'Payment disbursement not found.');
    throw err;
  }
}

async function handlePaymentRequestProofAttachment(req, res, paymentRequestId) {
  const organizationId = requireOrganizationId(req, res); if (!organizationId) return true;
  if (req.method !== 'POST') return false;
  const payload = await readJsonBody(req);
  if (!payload.fileName) return error(res, 400, 'VALIDATION_ERROR', 'fileName is required.');
  if (!payload.fileUrl) return error(res, 400, 'VALIDATION_ERROR', 'fileUrl is required.');
  try { return created(res, await createPaymentProofAttachment({ organizationId, paymentRequestId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.'); if (err.code === 'PAYMENT_REQUEST_PROOF_INVALID_STATE') return error(res, 409, 'PAYMENT_REQUEST_PROOF_INVALID_STATE', err.message || 'Payment proof is not allowed in current state.'); if (err.code === 'PAYMENT_DISBURSEMENT_NOT_FOUND') return error(res, 404, 'PAYMENT_DISBURSEMENT_NOT_FOUND', 'Payment disbursement not found.'); throw err; }
}

async function handlePaymentRequestDisbursements(req, res, paymentRequestId) {
  const organizationId = requireOrganizationId(req, res); if (!organizationId) return true;
  if (req.method === 'GET') { try { return ok(res, await listPaymentRequestDisbursements({ organizationId, paymentRequestId }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.'); throw err; } }
  if (req.method === 'POST') { const payload = await readJsonBody(req); if (!payload.paymentMethod) return error(res, 400, 'VALIDATION_ERROR', 'paymentMethod is required.'); if (payload.paidAmount === undefined || payload.paidAmount === null) return error(res, 400, 'VALIDATION_ERROR', 'paidAmount is required.'); if (!payload.currency) return error(res, 400, 'VALIDATION_ERROR', 'currency is required.'); try { return created(res, await createPaymentRequestDisbursement({ organizationId, paymentRequestId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_REQUEST_NOT_FOUND') return error(res, 404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found.'); if (err.code === 'PAYMENT_REQUEST_DISBURSEMENT_INVALID_STATE') return error(res, 409, 'PAYMENT_REQUEST_DISBURSEMENT_INVALID_STATE', err.message || 'Disbursement is not allowed in current state.'); throw err; } }
  return false;
}

async function handlePaymentDisbursementById(req, res, paymentDisbursementId) {
  const organizationId = requireOrganizationId(req, res); if (!organizationId) return true;
  if (req.method !== 'PATCH') return false;
  const payload = await readJsonBody(req);
  try { return ok(res, await updatePaymentRequestDisbursement({ organizationId, paymentDisbursementId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION }); } catch (err) { if (err.code === 'PAYMENT_DISBURSEMENT_NOT_FOUND') return error(res, 404, 'PAYMENT_DISBURSEMENT_NOT_FOUND', 'Payment disbursement not found.'); if (err.code === 'PAYMENT_ATTACHMENT_NOT_FOUND') return error(res, 404, 'PAYMENT_ATTACHMENT_NOT_FOUND', 'Payment proof attachment not found.'); throw err; }
}

module.exports = {
  handlePaymentRequests,
  handlePaymentRequestById,
  handlePaymentRequestAction,
  handlePaymentRequestLines,
  handlePaymentRequestLineById,
  handlePaymentRequestInvoices,
  handlePaymentRequestInvoiceById,
  handlePaymentRequestAttachments,
  handlePaymentRequestAttachmentById,
  handlePaymentRequestAttachProofFromQueue,
  handlePaymentRequestProofAttachment,
  handlePaymentRequestDisbursements,
  handlePaymentDisbursementById,
};
