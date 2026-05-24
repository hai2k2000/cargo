const { ok, created, error } = require('../../lib/http');
const { readJsonBody } = require('../../lib/request');
const { requireOrganizationId, handleKnownError } = require('../../lib/controller-helpers');
const { listWorkLogsByAssignment, createWorkLog, updateWorkLog } = require('./service');
const { requirePermission } = require('../../lib/permissions');

function validateCreatePayload(payload) {
  if (!payload.assignmentId) return 'assignmentId is required.';
  if (!payload.workDate) return 'workDate is required.';
  return null;
}

async function handleWorkLogs(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const payload = await readJsonBody(req);
    const validationError = validateCreatePayload(payload);
    if (validationError) return error(res, 400, 'VALIDATION_ERROR', validationError);

    try {
      return created(res, await createWorkLog({ organizationId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'ASSIGNMENT_NOT_FOUND', status: 404, responseCode: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleWorkLogById(req, res, workLogId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;
    const payload = await readJsonBody(req);
    try {
      return ok(res, await updateWorkLog({ organizationId, workLogId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'WORK_LOG_NOT_FOUND', status: 404, responseCode: 'WORK_LOG_NOT_FOUND', message: 'Work log not found.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleWorkLogsByAssignment(req, res, assignmentId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOOKING_VIEW'))) return true;
    return ok(res, await listWorkLogsByAssignment({ organizationId, assignmentId }));
  }

  return false;
}

module.exports = { handleWorkLogs, handleWorkLogById, handleWorkLogsByAssignment };
