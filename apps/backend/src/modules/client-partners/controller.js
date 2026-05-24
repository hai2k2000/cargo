const { ok, created, error } = require('../../lib/http');
const { parseRequestUrl, readJsonBody, getPagination } = require('../../lib/request');
const { requireOrganizationId, handleKnownError } = require('../../lib/controller-helpers');
const { listClientPartners, getClientPartnerById, createClientPartner, updateClientPartner } = require('./service');
const { requirePermission } = require('../../lib/permissions');

const ALLOWED_PARTNER_TYPES = new Set(['SUPPLIER', 'FREIGHT_FORWARDER']);
const ALLOWED_STATUS = new Set(['ACTIVE', 'INACTIVE']);

function validateCreatePayload(payload) {
  if (!payload.clientId || typeof payload.clientId !== 'string') return 'clientId is required.';
  if (!payload.partnerType || !ALLOWED_PARTNER_TYPES.has(payload.partnerType)) return 'partnerType must be SUPPLIER or FREIGHT_FORWARDER.';
  if (!payload.companyName || typeof payload.companyName !== 'string') return 'companyName is required.';
  if (payload.status !== undefined && !ALLOWED_STATUS.has(payload.status)) return 'status must be ACTIVE or INACTIVE.';
  return null;
}

function validatePatchPayload(payload) {
  if (payload.partnerType !== undefined && !ALLOWED_PARTNER_TYPES.has(payload.partnerType)) return 'partnerType must be SUPPLIER or FREIGHT_FORWARDER.';
  if (payload.status !== undefined && !ALLOWED_STATUS.has(payload.status)) return 'status must be ACTIVE or INACTIVE.';
  if (payload.companyName !== undefined && (!payload.companyName || typeof payload.companyName !== 'string')) return 'companyName cannot be empty.';
  if (payload.clientId !== undefined && (!payload.clientId || typeof payload.clientId !== 'string')) return 'clientId cannot be empty.';
  return null;
}

async function handleClientPartners(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listClientPartners({
      organizationId,
      clientId: url.searchParams.get('clientId') || undefined,
      partnerType: url.searchParams.get('partnerType') || undefined,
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
      return created(res, await createClientPartner({ organizationId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleClientPartnerById(req, res, partnerId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    try {
      return ok(res, await getClientPartnerById({ organizationId, partnerId }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_PARTNER_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_PARTNER_NOT_FOUND', message: 'Client partner not found.' },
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
      return ok(res, await updateClientPartner({ organizationId, partnerId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_PARTNER_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_PARTNER_NOT_FOUND', message: 'Client partner not found.' },
        { codes: ['CLIENT_NOT_FOUND'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

module.exports = { handleClientPartners, handleClientPartnerById };
