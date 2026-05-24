const { ok, created, error } = require('../../lib/http');
const { parseRequestUrl, getPagination, readJsonBody } = require('../../lib/request');
const { ACTION_CONTRACT_VERSION } = require('../../contracts/actions');
const { requireOrganizationId, getUserId, handleKnownError } = require('../../lib/controller-helpers');
const { listCostRecords, createCostRecord, updateCostRecord, deleteCostRecord, getBookingCostSummary } = require('./service');
const { requirePermission } = require('../../lib/permissions');

async function handleCostRecords(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listCostRecords({ organizationId, bookingJobId: url.searchParams.get('bookingJobId') || undefined, assignmentId: url.searchParams.get('assignmentId') || undefined, paymentRequestId: url.searchParams.get('paymentRequestId') || undefined, costType: url.searchParams.get('costType') || undefined, ...pagination });
    return ok(res, result.items, { ...result.meta, contractVersion: ACTION_CONTRACT_VERSION });
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    const payload = await readJsonBody(req);
    if (!payload.bookingJobId) return error(res, 400, 'VALIDATION_ERROR', 'bookingJobId is required.');
    try {
      return created(res, await createCostRecord({ organizationId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [
        { code: 'VALIDATION_ERROR', status: 400, responseCode: 'VALIDATION_ERROR', message: (e) => e.message },
        { code: 'BOOKING_JOB_NOT_FOUND', status: 404, responseCode: 'BOOKING_JOB_NOT_FOUND', message: 'Booking job not found.' },
        { code: 'ASSIGNMENT_NOT_FOUND', status: 404, responseCode: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found.' },
        { code: 'PAYMENT_REQUEST_NOT_FOUND', status: 404, responseCode: 'PAYMENT_REQUEST_NOT_FOUND', message: 'Payment request not found.' },
        { code: 'ASSIGNMENT_BOOKING_MISMATCH', status: 409, responseCode: 'ASSIGNMENT_BOOKING_MISMATCH', message: 'Assignment does not belong to booking job.' },
        { code: 'PAYMENT_REQUEST_BOOKING_MISMATCH', status: 409, responseCode: 'PAYMENT_REQUEST_BOOKING_MISMATCH', message: 'Payment request does not belong to booking job.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleCostRecordById(req, res, costRecordId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    const payload = await readJsonBody(req);
    try {
      return ok(res, await updateCostRecord({ organizationId, costRecordId, actorUserId: getUserId(req), payload }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [
        { code: 'VALIDATION_ERROR', status: 400, responseCode: 'VALIDATION_ERROR', message: (e) => e.message },
        { code: 'COST_RECORD_NOT_FOUND', status: 404, responseCode: 'COST_RECORD_NOT_FOUND', message: 'Cost record not found.' },
        { code: 'BOOKING_JOB_NOT_FOUND', status: 404, responseCode: 'BOOKING_JOB_NOT_FOUND', message: 'Booking job not found.' },
        { code: 'ASSIGNMENT_NOT_FOUND', status: 404, responseCode: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found.' },
        { code: 'PAYMENT_REQUEST_NOT_FOUND', status: 404, responseCode: 'PAYMENT_REQUEST_NOT_FOUND', message: 'Payment request not found.' },
        { code: 'ASSIGNMENT_BOOKING_MISMATCH', status: 409, responseCode: 'ASSIGNMENT_BOOKING_MISMATCH', message: 'Assignment does not belong to booking job.' },
        { code: 'PAYMENT_REQUEST_BOOKING_MISMATCH', status: 409, responseCode: 'PAYMENT_REQUEST_BOOKING_MISMATCH', message: 'Payment request does not belong to booking job.' },
      ])) return true;
      throw err;
    }
  }

  if (req.method === 'DELETE') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    try {
      return ok(res, await deleteCostRecord({ organizationId, costRecordId, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'COST_RECORD_NOT_FOUND', status: 404, responseCode: 'COST_RECORD_NOT_FOUND', message: 'Cost record not found.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleBookingCostSummary(req, res, bookingJobId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'PAYMENT_REVIEW_COORDINATOR'))) return true;
    try {
      return ok(res, await getBookingCostSummary({ organizationId, bookingJobId }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'BOOKING_JOB_NOT_FOUND', status: 404, responseCode: 'BOOKING_JOB_NOT_FOUND', message: 'Booking job not found.' }])) return true;
      throw err;
    }
  }

  return false;
}

module.exports = { handleCostRecords, handleCostRecordById, handleBookingCostSummary };
