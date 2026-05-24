const { ok, created, error } = require('../../lib/http');
const { parseRequestUrl, readJsonBody, getPagination } = require('../../lib/request');
const { requireOrganizationId, getUserId, handleKnownError } = require('../../lib/controller-helpers');
const { listImportBatches, createImportBatch, createTemplateImportBatch, getImportBatchDetail, listImportBatchRows, updateImportBatchRow, validateImportBatch } = require('./service');
const { requirePermission } = require('../../lib/permissions');

function validateCreatePayload(payload) {
  if (!payload.sourceType && !payload.templateKey) return 'sourceType is required unless templateKey is provided.';
  if (payload.rows !== undefined && !Array.isArray(payload.rows)) return 'rows must be an array when provided.';
  return null;
}

async function handleImportBatches(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const url = parseRequestUrl(req);
    const pagination = getPagination(url.searchParams);
    const result = await listImportBatches({ organizationId, sourceType: url.searchParams.get('sourceType') || undefined, importStatus: url.searchParams.get('importStatus') || undefined, ...pagination });
    return ok(res, result.items, result.meta);
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    const validationError = validateCreatePayload(payload);
    if (validationError) return error(res, 400, 'VALIDATION_ERROR', validationError);
    if (payload.templateKey) {
      try {
        return created(res, await createTemplateImportBatch({ organizationId, importedByUserId: getUserId(req), payload }));
      } catch (err) {
        if (handleKnownError(res, err, [{ code: 'UNSUPPORTED_TEMPLATE_KEY', status: 400, responseCode: 'UNSUPPORTED_TEMPLATE_KEY', message: 'Unsupported import template.' }])) return true;
        throw err;
      }
    }
    return created(res, await createImportBatch({ organizationId, importedByUserId: getUserId(req), payload }));
  }

  return false;
}

async function handleImportBatchById(req, res, importBatchId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    try {
      return ok(res, await getImportBatchDetail({ organizationId, importBatchId }));
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'IMPORT_BATCH_NOT_FOUND', status: 404, responseCode: 'IMPORT_BATCH_NOT_FOUND', message: 'Import batch not found.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleImportBatchRows(req, res, importBatchId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    try {
      const url = parseRequestUrl(req);
      const pagination = getPagination(url.searchParams);
      const result = await listImportBatchRows({ organizationId, importBatchId, validationStatus: url.searchParams.get('validationStatus') || undefined, ...pagination });
      return ok(res, result.items, result.meta);
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'IMPORT_BATCH_NOT_FOUND', status: 404, responseCode: 'IMPORT_BATCH_NOT_FOUND', message: 'Import batch not found.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleImportBatchRowById(req, res, importBatchId, rowId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    try {
      return ok(res, await updateImportBatchRow({ organizationId, importBatchId, rowId, payload }));
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'IMPORT_BATCH_ROW_NOT_FOUND', status: 404, responseCode: 'IMPORT_BATCH_ROW_NOT_FOUND', message: 'Import batch row not found.' }])) return true;
      throw err;
    }
  }

  return false;
}

async function handleImportBatchValidate(req, res, importBatchId) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    try {
      return ok(res, await validateImportBatch({ organizationId, importBatchId }));
    } catch (err) {
      if (handleKnownError(res, err, [{ code: 'IMPORT_BATCH_NOT_FOUND', status: 404, responseCode: 'IMPORT_BATCH_NOT_FOUND', message: 'Import batch not found.' }])) return true;
      throw err;
    }
  }

  return false;
}

module.exports = { handleImportBatches, handleImportBatchById, handleImportBatchRows, handleImportBatchRowById, handleImportBatchValidate };
