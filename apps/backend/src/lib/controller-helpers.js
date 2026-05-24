const { error } = require('./http');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;
const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID || null;

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

function requireOrganizationId(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
    return null;
  }
  return organizationId;
}

function getUserId(req) {
  return req.headers['x-user-id'] || DEFAULT_USER_ID;
}

function getAuthContext(req) {
  const explicitUserId = req.headers['x-user-id'] || null;
  const effectiveUserId = explicitUserId || DEFAULT_USER_ID;
  return {
    explicitUserId,
    effectiveUserId,
    usesDefaultUser: !explicitUserId && Boolean(DEFAULT_USER_ID),
  };
}

function handleKnownError(res, err, mapping) {
  for (const rule of mapping) {
    const matches = Array.isArray(rule.codes) ? rule.codes.includes(err.code) : err.code === rule.code;
    if (!matches) continue;
    error(res, rule.status, rule.responseCode || err.code || 'ERROR', typeof rule.message === 'function' ? rule.message(err) : (rule.message || err.message || 'Request failed.'), rule.details ? rule.details(err) : undefined);
    return true;
  }
  return false;
}

module.exports = {
  getOrganizationId,
  requireOrganizationId,
  getUserId,
  getAuthContext,
  handleKnownError,
};
