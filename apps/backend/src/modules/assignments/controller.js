const { ok, created, error } = require('../../lib/http');
const { readJsonBody } = require('../../lib/request');
const { ACTION_CONTRACT_VERSION } = require('../../contracts/actions');
const { requireOrganizationId, getUserId, handleKnownError } = require('../../lib/controller-helpers');
const { listAssignmentsByBooking, getAssignmentDetail, createAssignment, updateAssignment, transitionAssignment } = require('./service');
const { requirePermission } = require('../../lib/permissions');

function validateCreatePayload(payload) {
  if (!payload.bookingJobId) return 'bookingJobId is required.';
  if (!payload.inspectorId) return 'inspectorId is required.';
  if (!payload.roleType) return 'roleType is required.';
  return null;
}

async function handleAssignments(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const payload = await readJsonBody(req);
    const validationError = validateCreatePayload(payload);
    if (validationError) return error(res, 400, 'VALIDATION_ERROR', validationError);

    try {
      const assignment = await createAssignment({ organizationId, assignedByUserId: getUserId(req), actorUserId: getUserId(req), payload });
      return created(res, assignment, { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [
        { code: 'BOOKING_JOB_NOT_FOUND', status: 404, responseCode: 'BOOKING_JOB_NOT_FOUND', message: 'Booking job not found.' },
        { code: 'INSPECTOR_NOT_FOUND', status: 404, responseCode: 'INSPECTOR_NOT_FOUND', message: 'Inspector not found.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleAssignmentById(req, res, assignmentId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    try {
      return ok(res, await getAssignmentDetail({ organizationId, assignmentId }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'ASSIGNMENT_NOT_FOUND', status: 404, responseCode: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found.' }])) return true;
      throw err;
    }
  }

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const payload = await readJsonBody(req);
    try {
      return ok(res, await updateAssignment({ organizationId, assignmentId, payload, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'ASSIGNMENT_NOT_FOUND', status: 404, responseCode: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleAssignmentsByBooking(req, res, bookingJobId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    return ok(res, await listAssignmentsByBooking({ organizationId, bookingJobId }), { contractVersion: ACTION_CONTRACT_VERSION });
  }

  return false;
}

async function handleAssignmentAction(req, res, assignmentId, action) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOOKING_WORKFLOW_TRANSITION'))) return true;
    const payload = await readJsonBody(req);
    try {
      return ok(res, await transitionAssignment({ organizationId, assignmentId, action, reason: payload.reason, actorUserId: getUserId(req) }), { contractVersion: ACTION_CONTRACT_VERSION });
    } catch (err) {
      if (handleKnownError(res, err, [
        { code: 'ASSIGNMENT_NOT_FOUND', status: 404, responseCode: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found.' },
        { code: 'ASSIGNMENT_INVALID_STATE', status: 409, responseCode: 'ASSIGNMENT_INVALID_STATE', message: 'Assignment cannot transition from current state.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

module.exports = { handleAssignments, handleAssignmentById, handleAssignmentsByBooking, handleAssignmentAction };
