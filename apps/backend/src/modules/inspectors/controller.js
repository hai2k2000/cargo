const { ok, created, error } = require('../../lib/http');
const { parseRequestUrl, readJsonBody, getPagination } = require('../../lib/request');
const { requireOrganizationId, handleKnownError } = require('../../lib/controller-helpers');
const { listInspectors, getInspectorById, createInspector, updateInspector, bulkUpdateInspectors } = require('./service');
const { requirePermission } = require('../../lib/permissions');

function validateCreatePayload(payload) {
  if (!payload.fullName || typeof payload.fullName !== 'string') return 'Inspector fullName is required.';
  if (!payload.inspectorType || typeof payload.inspectorType !== 'string') return 'Inspector inspectorType is required.';
  return null;
}

async function handleInspectors(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listInspectors({ organizationId, search: url.searchParams.get('search') || undefined, country: url.searchParams.get('country') || undefined, city: url.searchParams.get('city') || undefined, type: url.searchParams.get('type') || undefined, status: url.searchParams.get('status') || undefined, availabilityStatus: url.searchParams.get('availabilityStatus') || undefined, ...pagination });
    return ok(res, result.items, result.meta);
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    const validationError = validateCreatePayload(payload);
    if (validationError) return error(res, 400, 'VALIDATION_ERROR', validationError);

    try {
      return created(res, await createInspector({ organizationId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'P2002', status: 409, responseCode: 'INSPECTOR_DUPLICATE_CODE', message: 'Inspector code already exists in this organization.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleInspectorById(req, res, inspectorId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    try {
      return ok(res, await getInspectorById({ organizationId, inspectorId }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['INSPECTOR_NOT_FOUND', 'P2025'], status: 404, responseCode: 'INSPECTOR_NOT_FOUND', message: 'Inspector not found.' },
      ])) return true;
      throw err;
    }
  }

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    try {
      return ok(res, await updateInspector({ organizationId, inspectorId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['INSPECTOR_NOT_FOUND', 'P2025'], status: 404, responseCode: 'INSPECTOR_NOT_FOUND', message: 'Inspector not found.' },
        { code: 'P2002', status: 409, responseCode: 'INSPECTOR_DUPLICATE_CODE', message: 'Inspector code already exists in this organization.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleInspectorBulk(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;
  if (req.method !== 'POST') return false;
  if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
  const payload = await readJsonBody(req);
  const inspectorIds = Array.isArray(payload.inspectorIds) ? payload.inspectorIds : [];
  if (!inspectorIds.length) return error(res, 400, 'VALIDATION_ERROR', 'inspectorIds is required.');
  return ok(res, await bulkUpdateInspectors({ organizationId, inspectorIds, payload: payload.data || {} }));
}

module.exports = { handleInspectors, handleInspectorById, handleInspectorBulk };
