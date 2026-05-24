const { created, error, ok } = require('../../lib/http');
const { parseRequestUrl, readJsonBody } = require('../../lib/request');
const { listBoardViews, createBoardView, updateBoardView, deleteBoardView, setDefaultBoardView } = require('./service');
const { requirePermission } = require('../../lib/permissions');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;
const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID || null;

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

function getActorUserId(req) {
  return req.headers['x-user-id'] || DEFAULT_USER_ID;
}

async function handleBoardViews(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context.');

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    const url = parseRequestUrl(req);
    const boardType = String(url.searchParams.get('boardType') || 'OPERATIONS').toUpperCase();
    const items = await listBoardViews({ organizationId, boardType, actorUserId: getActorUserId(req) });
    return ok(res, items);
  }

  if (req.method === 'POST') {
    if (!(await requirePermission(req, res, 'BOARD_MANAGE'))) return true;
    try {
      const body = await readJsonBody(req);
      const data = await createBoardView({ organizationId, actorUserId: getActorUserId(req), input: body });
      return created(res, data);
    } catch (err) {
      return error(res, err.statusCode || 400, err.code || 'BOARD_VIEW_CREATE_FAILED', err.message || 'Failed to create board view.', err.details || null);
    }
  }

  return false;
}

async function handleBoardViewById(req, res, boardViewId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context.');

  try {
    if (req.method === 'PATCH') {
      if (!(await requirePermission(req, res, 'BOARD_MANAGE'))) return true;
      const body = await readJsonBody(req);
      const data = await updateBoardView({ organizationId, actorUserId: getActorUserId(req), boardViewId, input: body });
      return ok(res, data);
    }
    if (req.method === 'DELETE') {
      if (!(await requirePermission(req, res, 'BOARD_MANAGE'))) return true;
      const data = await deleteBoardView({ organizationId, boardViewId });
      return ok(res, data);
    }
    if (req.method === 'POST') {
      if (!(await requirePermission(req, res, 'BOARD_MANAGE'))) return true;
      const data = await setDefaultBoardView({ organizationId, actorUserId: getActorUserId(req), boardViewId });
      return ok(res, data);
    }
  } catch (err) {
    return error(res, err.statusCode || 400, err.code || 'BOARD_VIEW_REQUEST_FAILED', err.message || 'Board view request failed.', err.details || null);
  }

  return false;
}

module.exports = {
  handleBoardViews,
  handleBoardViewById,
};
