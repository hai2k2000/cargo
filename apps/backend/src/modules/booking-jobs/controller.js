const { ok, error } = require('../../lib/http');
const { parseRequestUrl, getPagination, readJsonBody } = require('../../lib/request');
const { ACTION_CONTRACT_VERSION } = require('../../contracts/actions');
const { listBookingJobs, createBookingJob, updateBookingJob, commitImportBatch, getBookingJobDetail, transitionBookingJob } = require('./service');
const { requireOrganizationId, getBlockedBookingPatchFields, getUserId } = require('./controller-lib');
const { requirePermission } = require('../../lib/permissions');

async function handleBookingJobs(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listBookingJobs({
      organizationId,
      search: url.searchParams.get('search') || undefined,
      clientId: url.searchParams.get('clientId') || undefined,
      bookingStatus: url.searchParams.get('bookingStatus') || undefined,
      caseStage: url.searchParams.get('caseStage') || undefined,
      caseSubstatus: url.searchParams.get('caseSubstatus') || undefined,
      matchingStatus: url.searchParams.get('matchingStatus') || undefined,
      assignmentStatus: url.searchParams.get('assignmentStatus') || undefined,
      approvalStatus: url.searchParams.get('approvalStatus') || undefined,
      evidenceStatus: url.searchParams.get('evidenceStatus') || undefined,
      finalizationStatus: url.searchParams.get('finalizationStatus') || undefined,
      isBlocked: url.searchParams.get('isBlocked') === 'true' ? true : url.searchParams.get('isBlocked') === 'false' ? false : undefined,
      ...pagination,
    });
    return ok(res, result.items, { ...result.meta, contractVersion: ACTION_CONTRACT_VERSION });
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const payload = await readJsonBody(req);
    if (!payload.clientId) return error(res, 400, 'VALIDATION_ERROR', 'clientId is required.');
    try {
      return ok(res, await createBookingJob({ organizationId, payload }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (err.code === 'P2002') return error(res, 409, 'BOOKING_DUPLICATE', 'Booking unique constraint failed.');
      if (err.code === 'CLIENT_NOT_FOUND') return error(res, 404, 'CLIENT_NOT_FOUND', 'Client not found.');
      if (err.code === 'CLIENT_PARTNER_NOT_FOUND') return error(res, 404, 'CLIENT_PARTNER_NOT_FOUND', 'Client partner not found.');
      if (err.code === 'CLIENT_LOCATION_NOT_FOUND') return error(res, 404, 'CLIENT_LOCATION_NOT_FOUND', 'Client location not found.');
      if (err.code === 'BOOKING_PARTNER_CLIENT_MISMATCH') return error(res, 409, 'BOOKING_PARTNER_CLIENT_MISMATCH', err.message || 'partnerId must belong to the same client as the booking.');
      if (err.code === 'BOOKING_LOCATION_CLIENT_MISMATCH') return error(res, 409, 'BOOKING_LOCATION_CLIENT_MISMATCH', err.message || 'locationId must belong to the same client as the booking.');
      if (err.code === 'BOOKING_PARTNER_LOCATION_MISMATCH') return error(res, 409, 'BOOKING_PARTNER_LOCATION_MISMATCH', err.message || 'locationId must belong to the selected partner.');
      throw err;
    }
  }

  return false;
}

async function handleBookingJobById(req, res, bookingJobId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    try {
      return ok(res, await getBookingJobDetail({ organizationId, bookingJobId }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (err.code === 'BOOKING_JOB_NOT_FOUND') return error(res, 404, 'BOOKING_JOB_NOT_FOUND', 'Booking job not found.');
      throw err;
    }
  }

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const payload = await readJsonBody(req);
    const blockedFields = getBlockedBookingPatchFields(payload);
    if (blockedFields.length > 0) {
      return error(res, 400, 'BOOKING_WORKFLOW_FIELDS_IMMUTABLE', `Use action endpoints for workflow fields: ${blockedFields.join(', ')}.`, { blockedFields });
    }
    try {
      return ok(res, await updateBookingJob({ organizationId, bookingJobId, payload, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (err.code === 'BOOKING_JOB_NOT_FOUND') return error(res, 404, 'BOOKING_JOB_NOT_FOUND', 'Booking job not found.');
      if (err.code === 'P2002') return error(res, 409, 'BOOKING_DUPLICATE', 'Booking unique constraint failed.');
      if (err.code === 'CLIENT_NOT_FOUND') return error(res, 404, 'CLIENT_NOT_FOUND', 'Client not found.');
      if (err.code === 'CLIENT_PARTNER_NOT_FOUND') return error(res, 404, 'CLIENT_PARTNER_NOT_FOUND', 'Client partner not found.');
      if (err.code === 'CLIENT_LOCATION_NOT_FOUND') return error(res, 404, 'CLIENT_LOCATION_NOT_FOUND', 'Client location not found.');
      if (err.code === 'BOOKING_PARTNER_CLIENT_MISMATCH') return error(res, 409, 'BOOKING_PARTNER_CLIENT_MISMATCH', err.message || 'partnerId must belong to the same client as the booking.');
      if (err.code === 'BOOKING_LOCATION_CLIENT_MISMATCH') return error(res, 409, 'BOOKING_LOCATION_CLIENT_MISMATCH', err.message || 'locationId must belong to the same client as the booking.');
      if (err.code === 'BOOKING_PARTNER_LOCATION_MISMATCH') return error(res, 409, 'BOOKING_PARTNER_LOCATION_MISMATCH', err.message || 'locationId must belong to the selected partner.');
      throw err;
    }
  }

  return false;
}

async function handleBookingJobImportCommit(req, res, importBatchId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;
  if (req.method !== 'POST') return false;
  try {
    return ok(res, await commitImportBatch({ organizationId, importBatchId }), { contractVersion: ACTION_CONTRACT_VERSION });
  } catch (err) {
    if (err.code === 'IMPORT_BATCH_NOT_FOUND') return error(res, 404, 'IMPORT_BATCH_NOT_FOUND', 'Import batch not found.');
    throw err;
  }
}

async function handleBookingJobAction(req, res, bookingJobId, action) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;
  if (req.method !== 'POST') return false;
  if (!(await requirePermission(req, res, 'BOOKING_WORKFLOW_TRANSITION'))) return true;
  const payload = await readJsonBody(req);
  try {
    return ok(res, await transitionBookingJob({ organizationId, bookingJobId, action, reason: payload.reason, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION });
  } catch (err) {
    if (err.code === 'BOOKING_JOB_NOT_FOUND') return error(res, 404, 'BOOKING_JOB_NOT_FOUND', 'Booking job not found.');
    if (err.code === 'BOOKING_INVALID_STATE') return error(res, 409, 'BOOKING_INVALID_STATE', err.message || 'Booking cannot transition from current state.');
    if (err.code === 'BOOKING_MATCHING_NOT_READY') return error(res, 409, 'BOOKING_MATCHING_NOT_READY', err.message || 'Booking matching status is not ready for assignment.');
    if (err.code === 'BOOKING_NOT_CLOSABLE') return error(res, 409, 'BOOKING_NOT_CLOSABLE', err.message || 'Booking cannot be closed yet.');
    if (err.code === 'BOOKING_INVALID_ACTION') return error(res, 400, 'BOOKING_INVALID_ACTION', err.message || 'Booking action is not supported.');
    if (err.code === 'BOOKING_COST_NOT_READY') return error(res, 409, 'BOOKING_COST_NOT_READY', err.message || 'Booking cost is not ready for this action.');
    if (err.code === 'CERTIFICATE_REQUEST_REQUIRED') return error(res, 409, 'CERTIFICATE_REQUEST_REQUIRED', err.message || 'Request the certificate before marking it received.');
    if (err.code === 'CERTIFICATE_RECEIVED_REQUIRED') return error(res, 409, 'CERTIFICATE_RECEIVED_REQUIRED', err.message || 'Mark the certificate received before verifying it.');
    if (err.code === 'CERTIFICATE_DOCUMENT_REQUIRED') return error(res, 409, 'CERTIFICATE_DOCUMENT_REQUIRED', err.message || 'Add at least one certificate document before verifying it.');
    throw err;
  }
}

module.exports = {
  handleBookingJobs,
  handleBookingJobById,
  handleBookingJobImportCommit,
  handleBookingJobAction,
};
