const { ok, error } = require('../../lib/http');
const { requireOrganizationId, getUserId } = require('../../lib/controller-helpers');
const { readJsonBody } = require('../../lib/request');
const { listWorkspaceFavorites, updateWorkspaceFavorites } = require('./service');
const { requirePermission } = require('../../lib/permissions');

async function handleWorkspaceFavorites(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    return ok(res, await listWorkspaceFavorites({ organizationId }));
  }
  if (req.method === 'PUT') {
    if (!(await requirePermission(req, res, 'WORKSPACE_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    if (payload.pins && !Array.isArray(payload.pins)) {
      return error(res, 400, 'WORKSPACE_FAVORITES_INVALID', 'pins must be an array.');
    }
    return ok(res, await updateWorkspaceFavorites({ organizationId, payload, actorUserId: getUserId(req) }));
  }
  return false;
}

module.exports = { handleWorkspaceFavorites };
