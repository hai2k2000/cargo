const { ok, created, error } = require('../../lib/http');
const { readJsonBody } = require('../../lib/request');
const { requireOrganizationId, handleKnownError } = require('../../lib/controller-helpers');
const { listInspectorRates, createInspectorRate, updateInspectorRate } = require('./service');
const { requirePermission } = require('../../lib/permissions');

function validateCreatePayload(payload) {
  if (!payload.rateType) return 'rateType is required.';
  if (!payload.currency) return 'currency is required.';
  if (payload.unitRate === undefined || payload.unitRate === null) return 'unitRate is required.';
  if (!payload.effectiveFrom) return 'effectiveFrom is required.';
  return null;
}

async function handleInspectorRates(req, res, inspectorId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    try {
      return ok(res, await listInspectorRates({ organizationId, inspectorId }));
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'INSPECTOR_NOT_FOUND', status: 404, responseCode: 'INSPECTOR_NOT_FOUND', message: 'Inspector not found.' }])) return true;
      throw err;
    }
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    const validationError = validateCreatePayload(payload);
    if (validationError) return error(res, 400, 'VALIDATION_ERROR', validationError);

    try {
      return created(res, await createInspectorRate({ organizationId, inspectorId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { code: 'INSPECTOR_NOT_FOUND', status: 404, responseCode: 'INSPECTOR_NOT_FOUND', message: 'Inspector not found.' },
        { code: 'INSPECTOR_RATE_OVERLAP', status: 409, responseCode: 'INSPECTOR_RATE_OVERLAP', message: 'Overlapping active rate exists for the same inspector scope.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleInspectorRateById(req, res, inspectorId, rateId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    try {
      return ok(res, await updateInspectorRate({ organizationId, inspectorId, rateId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { code: 'INSPECTOR_NOT_FOUND', status: 404, responseCode: 'INSPECTOR_NOT_FOUND', message: 'Inspector not found.' },
        { code: 'INSPECTOR_RATE_NOT_FOUND', status: 404, responseCode: 'INSPECTOR_RATE_NOT_FOUND', message: 'Inspector rate not found.' },
        { code: 'INSPECTOR_RATE_OVERLAP', status: 409, responseCode: 'INSPECTOR_RATE_OVERLAP', message: 'Overlapping active rate exists for the same inspector scope.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

module.exports = { handleInspectorRates, handleInspectorRateById };
