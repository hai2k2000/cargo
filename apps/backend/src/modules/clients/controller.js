const { ok, created, error } = require('../../lib/http');
const { parseRequestUrl, readJsonBody, getPagination } = require('../../lib/request');
const { requireOrganizationId, handleKnownError } = require('../../lib/controller-helpers');
const { listClients, getClientById, listClientActivity, createClient, updateClient, bulkUpdateClients, listCustomerFieldDefinitions, createCustomerFieldDefinition, updateCustomerFieldDefinition } = require('./service');
const { requirePermission } = require('../../lib/permissions');

function validateCreatePayload(payload) {
  if (!payload.name || typeof payload.name !== 'string') return 'Client name is required.';
  return null;
}

async function handleClients(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const search = url.searchParams.get('search') || undefined;
    const status = url.searchParams.get('status') || undefined;
    const pagination = getPagination(url.searchParams);
    const includeOwnershipPools = url.searchParams.get('includeOwnershipPools') === '1';
    const result = await listClients({ organizationId, search, status, includeOwnershipPools, ...pagination });
    return ok(res, result.items, result.meta);
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    const validationError = validateCreatePayload(payload);
    if (validationError) return error(res, 400, 'VALIDATION_ERROR', validationError);

    try {
      return created(res, await createClient({ organizationId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'P2002', status: 409, responseCode: 'CLIENT_DUPLICATE_CODE', message: 'Client code already exists in this organization.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleClientById(req, res, clientId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    try {
      return ok(res, await getClientById({ organizationId, clientId }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
      ])) return true;
      throw err;
    }
  }

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    try {
      return ok(res, await updateClient({ organizationId, clientId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
        { code: 'P2002', status: 409, responseCode: 'CLIENT_DUPLICATE_CODE', message: 'Client code already exists in this organization.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleClientActivity(req, res, clientId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    try {
      return ok(res, await listClientActivity({ organizationId, clientId }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleClientCustomerFieldDefinitions(req, res, clientId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    try {
      return ok(res, await listCustomerFieldDefinitions({ organizationId, clientId }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
      ])) return true;
      throw err;
    }
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    try {
      return created(res, await createCustomerFieldDefinition({ organizationId, clientId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
        { code: 'VALIDATION_ERROR', status: 400, responseCode: 'VALIDATION_ERROR', message: err.message || 'Invalid field definition payload.' },
        { code: 'P2002', status: 409, responseCode: 'CUSTOMER_FIELD_DEFINITION_DUPLICATE', message: 'Field key already exists for this client.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleClientCustomerFieldDefinitionById(req, res, clientId, fieldId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    try {
      return ok(res, await updateCustomerFieldDefinition({ organizationId, clientId, fieldId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [
        { codes: ['CLIENT_NOT_FOUND', 'P2025'], status: 404, responseCode: 'CLIENT_NOT_FOUND', message: 'Client not found.' },
        { code: 'CUSTOMER_FIELD_DEFINITION_NOT_FOUND', status: 404, responseCode: 'CUSTOMER_FIELD_DEFINITION_NOT_FOUND', message: 'Customer field definition not found.' },
        { code: 'VALIDATION_ERROR', status: 400, responseCode: 'VALIDATION_ERROR', message: err.message || 'Invalid field definition payload.' },
        { code: 'P2002', status: 409, responseCode: 'CUSTOMER_FIELD_DEFINITION_DUPLICATE', message: 'Field key already exists for this client.' },
      ])) return true;
      throw err;
    }
  }

  return false;
}

async function handleClientBulk(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;
  if (req.method !== 'POST') return false;
  if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
  const payload = await readJsonBody(req);
  const clientIds = Array.isArray(payload.clientIds) ? payload.clientIds : [];
  if (!clientIds.length) return error(res, 400, 'VALIDATION_ERROR', 'clientIds is required.');
  return ok(res, await bulkUpdateClients({ organizationId, clientIds, payload: payload.data || {} }));
}

module.exports = { handleClients, handleClientById, handleClientActivity, handleClientCustomerFieldDefinitions, handleClientCustomerFieldDefinitionById, handleClientBulk };
