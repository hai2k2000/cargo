const { ok, error } = require('../../lib/http');
const { parseRequestUrl, getPagination, readJsonBody } = require('../../lib/request');
const { listUsers, getUserById, getUserPermissionDetail, updateUserProfile, updateUserPermissionRole, upsertUserPermissionGrant, removeUserPermissionGrant } = require('./service');
const { requirePermission } = require('../../lib/permissions');
const { getUserId } = require('../../lib/controller-helpers');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

async function handleUsers(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
  }

  if (req.method !== 'GET') {
    return false;
  }
  if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;

  const url = parseRequestUrl(req);
  const pagination = getPagination(url.searchParams);
  const role = url.searchParams.get('role') || undefined;
  const status = url.searchParams.get('status') || undefined;
  const search = url.searchParams.get('search') || undefined;

  const result = await listUsers({ organizationId, role, status, search, ...pagination });
  return ok(res, result.items, result.meta);
}

async function handleUserById(req, res, userId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context.');

  if (req.method === 'GET') {
    if (!(await requirePermission(req, res, 'BOARD_VIEW'))) return true;
    try {
      return ok(res, await getUserById({ organizationId, userId }));
    } catch (err) {
      if (err.code === 'USER_NOT_FOUND') return error(res, 404, 'USER_NOT_FOUND', err.message || 'User not found.');
      throw err;
    }
  }

  if (req.method === 'PATCH') {
    if (!(await requirePermission(req, res, 'MASTER_DATA_MANAGE'))) return true;
    try {
      const payload = await readJsonBody(req);
      return ok(res, await updateUserProfile({ organizationId, userId, payload, actorUserId: getUserId(req) || null }));
    } catch (err) {
      if (err.code === 'USER_NOT_FOUND') return error(res, 404, 'USER_NOT_FOUND', err.message || 'User not found.');
      if (err.code === 'VALIDATION_ERROR') return error(res, 400, 'VALIDATION_ERROR', err.message || 'Invalid user payload.', err.details || null);
      throw err;
    }
  }

  return false;
}

async function handleUserPermissionDetail(req, res, userId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context.');
  if (!(await requirePermission(req, res, 'WORKSPACE_MANAGE'))) return true;
  try {
    return ok(res, await getUserPermissionDetail({ organizationId, userId }));
  } catch (err) {
    if (err.code === 'USER_NOT_FOUND') return error(res, 404, 'USER_NOT_FOUND', err.message || 'User not found.');
    throw err;
  }
}

async function handleUserPermissionRole(req, res, userId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context.');
  if (req.method !== 'PATCH') return false;
  if (!(await requirePermission(req, res, 'WORKSPACE_MANAGE'))) return true;
  try {
    const payload = await readJsonBody(req);
    return ok(res, await updateUserPermissionRole({ organizationId, userId, permissionRole: payload.permissionRole || null, actorUserId: getUserId(req) || null }));
  } catch (err) {
    if (err.code === 'USER_NOT_FOUND') return error(res, 404, 'USER_NOT_FOUND', err.message || 'User not found.');
    throw err;
  }
}

async function handleUserPermissionGrant(req, res, userId) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) return error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context.');
  if (!(await requirePermission(req, res, 'WORKSPACE_MANAGE'))) return true;
  try {
    if (req.method === 'POST') {
      const payload = await readJsonBody(req);
      if (!payload.permission) return error(res, 400, 'VALIDATION_ERROR', 'permission is required.');
      return ok(res, await upsertUserPermissionGrant({ organizationId, userId, permission: payload.permission, granted: payload.granted !== false, note: payload.note || null, actorUserId: getUserId(req) || null }));
    }
    if (req.method === 'DELETE') {
      const url = parseRequestUrl(req);
      const permission = url.searchParams.get('permission') || '';
      if (!permission) return error(res, 400, 'VALIDATION_ERROR', 'permission is required.');
      return ok(res, await removeUserPermissionGrant({ organizationId, userId, permission, actorUserId: getUserId(req) || null }));
    }
  } catch (err) {
    if (err.code === 'USER_NOT_FOUND') return error(res, 404, 'USER_NOT_FOUND', err.message || 'User not found.');
    throw err;
  }
  return false;
}

module.exports = {
  handleUsers,
  handleUserById,
  handleUserPermissionDetail,
  handleUserPermissionRole,
  handleUserPermissionGrant,
};
