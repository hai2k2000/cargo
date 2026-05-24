const { created, error, ok } = require('../../lib/http');
const { parseRequestUrl, readJsonBody } = require('../../lib/request');
const { createBoardColumnDefinition, listBoardColumnDefinitions, updateBoardColumnDefinition, archiveBoardColumnDefinition } = require('./service');
const { setBoardRecordCustomValue } = require('./value-service');
const { requirePermission } = require('../../lib/permissions');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;
const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID || null;

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

function getActorUserId(req) {
  return req.headers['x-user-id'] || DEFAULT_USER_ID;
}

async function handleBoardColumns(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const boardType = String(url.searchParams.get('boardType') || 'OPERATIONS').toUpperCase();
    const items = await listBoardColumnDefinitions({ organizationId, boardType });
    return ok(res, items);
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOARD_MANAGE'))) return true;
    try {
      const body = await readJsonBody(req);
      const data = await createBoardColumnDefinition({
        organizationId,
        actorUserId: getActorUserId(req),
        input: body,
      });
      return created(res, data, { warnings: data.warnings || [] });
    } catch (err) {
      return error(res, err.statusCode || 400, err.code || 'BOARD_COLUMN_CREATE_FAILED', err.message || 'Failed to create board column.', err.details || null);
    }
  }

  return false;
}

async function handleBoardRecordCustomValue(req, res, bookingJobId, columnKey) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method !== 'PATCH') return false;
  if (!(await requirePermission(req, res, 'BOOKING_EDIT'))) return true;

  try {
    const body = await readJsonBody(req);
    const data = await setBoardRecordCustomValue({
      organizationId,
      actorUserId: getActorUserId(req),
      bookingJobId,
      columnKey,
      value: body.value ?? null,
    });
    return ok(res, data);
  } catch (err) {
    return error(res, err.statusCode || 400, err.code || 'BOARD_RECORD_CUSTOM_VALUE_UPDATE_FAILED', err.message || 'Failed to update board custom value.', err.details || null);
  }
}

async function handleBoardColumnByKey(req, res, columnKey) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }
  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'BOARD_MANAGE'))) return true;
    try {
      const body = await readJsonBody(req);
      const data = await updateBoardColumnDefinition({
        organizationId,
        actorUserId: getActorUserId(req),
        columnKey,
        input: body,
      });
      return ok(res, data, { warnings: data.warnings || [] });
    } catch (err) {
      return error(res, err.statusCode || 400, err.code || 'BOARD_COLUMN_UPDATE_FAILED', err.message || 'Failed to update board column.', err.details || null);
    }
  }

  if (req.method === 'DELETE') {
    if (!(await requirePermission(req, res, 'BOARD_MANAGE'))) return true;
    try {
      const data = await archiveBoardColumnDefinition({ organizationId, columnKey });
      return ok(res, data);
    } catch (err) {
      return error(res, err.statusCode || 400, err.code || 'BOARD_COLUMN_ARCHIVE_FAILED', err.message || 'Failed to archive board column.', err.details || null);
    }
  }

  return false;
}

module.exports = {
  handleBoardColumns,
  handleBoardColumnByKey,
  handleBoardRecordCustomValue,
};
