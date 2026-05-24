const { ok, created, error } = require('../../lib/http');
const { parseRequestUrl, readJsonBody, getPagination } = require('../../lib/request');
const { requireOrganizationId, handleKnownError } = require('../../lib/controller-helpers');
const { listClientLocations, getClientLocationById, createClientLocation, updateClientLocation } = require('./service');
const { requirePermission } = require('../../lib/permissions');

const ALLOWED_LOCATION_TYPES = new Set(['FACTORY', 'FACTORY_WAREHOUSE', 'CFS']);
const ALLOWED_STATUS = new Set(['ACTIVE', 'INACTIVE']);

function validateCreatePayload(payload) {
  if (!payload.clientId || typeof payload.clientId !== 'string') return 'clientId is required.';
  if (!payload.locationType || !ALLOWED_LOCATION_TYPES.has(payload.locationType)) return 'locationType must be FACTORY, FACTORY_WAREHOUSE, or CFS.';
  if (!payload.locationName || typeof payload.locationName !== 'string') return 'locationName is required.';
  if (payload.partnerId !== undefined && payload.partnerId !== null && typeof payload.partnerId !== 'string') return 'partnerId must be a string or null.';
  if (payload.status !== undefined && !ALLOWED_STATUS.has(payload.status)) return 'status must be ACTIVE or INACTIVE.';
  return null;
}

function validatePatchPayload(payload) {
  if (payload.locationType !== undefined && !ALLOWED_LOCATION_TYPES.has(payload.locationType)) return 'locationType must be FACTORY, FACTORY_WAREHOUSE, or CFS.';
  if (payload.locationName !== undefined && (!payload.locationName || typeof payload.locationName !== 'string')) return 'locationName cannot be empty.';
  if (payload.clientId !== undefined && (!payload.clientId || typeof payload.clientId !== 'string')) return 'clientId cannot be empty.';
  if (payload.partnerId !== undefined && payload.partnerId !== null && typeof payload.partnerId !== 'string') return 'partnerId must be a string or null.';
  if (payload.status !== undefined && !ALLOWED_STATUS.has(payload.status)) return 'status must be ACTIVE or INACTIVE.';
  return null;
}

async function handleClientLocations(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listClientLocations({
      organizationId,
      clientId: url.searchParams.get('clientId') || undefined,
      partnerId: url.searchParams.get('partnerId') || undefined,
      locationType: url.searchParams.get('locationType') || undefined,
      status: url.searchParams.get('status') || undefined,
      search: url.searchParams.get('search') || undefined,
      ...pagination,
    });
    return ok(res, result.items, result.meta);
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    const validationError = validateCreatePayload(payload);
    if (validationError) return error(res, 400, 'VALIDATION_ERROR', validationError);

    try {
      return created(res, await createClientLocation({ organizationId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
        { codes: ['CLIENT_PARTNER_NOT_FOUND'], status: 404, responseCode: 'CLIENT_PARTNER_NOT_FOUND', message: 'Client partner not found.' },
        { codes: ['CLIENT_LOCATION_PARTNER_CLIENT_MISMATCH'], status: 409, responseCode: 'CLIENT_LOCATION_PARTNER_CLIENT_MISMATCH', message: 'partnerId must belong to the same client.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleClientLocationById(req, res, locationId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    try {
      return ok(res, await getClientLocationById({ organizationId, locationId }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_LOCATION_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_LOCATION_NOT_FOUND', message: 'Client location not found.' },
      ])) return true;
      throw err;
    }
  }

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    const validationError = validatePatchPayload(payload);
    if (validationError) return error(res, 400, 'VALIDATION_ERROR', validationError);

    try {
      return ok(res, await updateClientLocation({ organizationId, locationId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_LOCATION_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_LOCATION_NOT_FOUND', message: 'Client location not found.' },
        { codes: ['CLIENT_NOT_FOUND'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
        { codes: ['CLIENT_PARTNER_NOT_FOUND'], status: 404, responseCode: 'CLIENT_PARTNER_NOT_FOUND', message: 'Client partner not found.' },
        { codes: ['CLIENT_LOCATION_PARTNER_CLIENT_MISMATCH'], status: 409, responseCode: 'CLIENT_LOCATION_PARTNER_CLIENT_MISMATCH', message: 'partnerId must belong to the same client.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

module.exports = { handleClientLocations, handleClientLocationById };
