const { ok, error } = require('../../lib/http');
const { requireOrganizationId, getUserId } = require('../../lib/controller-helpers');
const { readJsonBody } = require('../../lib/request');
const { listWorkspaceMenu, updateWorkspaceMenu } = require('./service');
const { requirePermission } = require('../../lib/permissions');
const { listWorkspaceSettingHistory } = require('./history-service');

async function handleWorkspaceMenu(req, res) {
  const organizationId = requireOrganizationId(req, res);
  if (!organizationId) return true;

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.searchParams.get('includeHistory') === '1') {
      return ok(res, await listWorkspaceSettingHistory({ organizationId, take: Number(url.searchParams.get('take') || 20) }));
    }
    return ok(res, await listWorkspaceMenu({ organizationId }));
  }

  if (req.method === 'PUT') {
    if (!(await requirePermission(req, res, 'WORKSPACE_MANAGE'))) return true;
    const payload = await readJsonBody(req);
    if (payload.groups && !Array.isArray(payload.groups)) {
      return error(res, 400, 'WORKSPACE_MENU_INVALID', 'groups must be an array.');
    }
    return ok(res, await updateWorkspaceMenu({ organizationId, payload, actorUserId: getUserId(req) }));
  }

  return false;
}

module.exports = { handleWorkspaceMenu };
