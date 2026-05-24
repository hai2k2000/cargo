const { ok, error } = require('../../lib/http');
const { ACTION_CONTRACT_VERSION } = require('../../contracts/actions');
const { getDashboardOverview } = require('./service');
const { requirePermission } = require('../../lib/permissions');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

async function handleDashboardOverview(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    const result = await getDashboardOverview({ organizationId });
    return ok(res, result, { contractVersion: ACTION_CONTRACT_VERSION });
  }

  return false;
}

module.exports = { handleDashboardOverview };
