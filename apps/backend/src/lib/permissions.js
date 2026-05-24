const { prisma } = require('./prisma');
const { error } = require('./http');
const { getOrganizationId, getUserId, getAuthContext } = require('./controller-helpers');
const { recordPermissionFailure } = require('./permission-diagnostics');

const ROLE_PERMISSION_MAP = {
  ADMIN: ['BOARD_VIEW', 'BOARD_MANAGE', 'BOOKING_VIEW', 'BOOKING_EDIT', 'BOOKING_WORKFLOW_TRANSITION', 'PAYMENT_REVIEW_COORDINATOR', 'PAYMENT_REVIEW_FINANCE', 'MASTER_DATA_MANAGE', 'WORKSPACE_MANAGE'],
  MANAGER: ['BOARD_VIEW', 'BOOKING_VIEW', 'BOOKING_EDIT', 'BOOKING_WORKFLOW_TRANSITION', 'PAYMENT_REVIEW_COORDINATOR', 'MASTER_DATA_MANAGE'],
  COORDINATOR: ['BOARD_VIEW', 'BOOKING_VIEW', 'BOOKING_EDIT', 'BOOKING_WORKFLOW_TRANSITION', 'PAYMENT_REVIEW_COORDINATOR'],
  FINANCE: ['BOARD_VIEW', 'BOOKING_VIEW', 'PAYMENT_REVIEW_FINANCE'],
  INSPECTOR_PORTAL_USER: ['BOOKING_VIEW'],
};

const PERMISSION_ROLE_MAP = {
  SUPER_ADMIN: ['BOARD_VIEW', 'BOARD_MANAGE', 'BOOKING_VIEW', 'BOOKING_EDIT', 'BOOKING_WORKFLOW_TRANSITION', 'PAYMENT_REVIEW_COORDINATOR', 'PAYMENT_REVIEW_FINANCE', 'MASTER_DATA_MANAGE', 'WORKSPACE_MANAGE'],
  OPS_ADMIN: ['BOARD_VIEW', 'BOARD_MANAGE', 'BOOKING_VIEW', 'BOOKING_EDIT', 'BOOKING_WORKFLOW_TRANSITION', 'PAYMENT_REVIEW_COORDINATOR', 'MASTER_DATA_MANAGE', 'WORKSPACE_MANAGE'],
  OPS_EDITOR: ['BOARD_VIEW', 'BOOKING_VIEW', 'BOOKING_EDIT', 'BOOKING_WORKFLOW_TRANSITION', 'PAYMENT_REVIEW_COORDINATOR'],
  OPS_VIEWER: ['BOARD_VIEW', 'BOOKING_VIEW'],
  FINANCE_ADMIN: ['BOARD_VIEW', 'BOOKING_VIEW', 'PAYMENT_REVIEW_COORDINATOR', 'PAYMENT_REVIEW_FINANCE'],
  FINANCE_REVIEWER: ['BOARD_VIEW', 'BOOKING_VIEW', 'PAYMENT_REVIEW_FINANCE'],
  INSPECTOR_PORTAL: ['BOOKING_VIEW'],
};

const APP_PERMISSIONS = ['BOARD_VIEW','BOARD_MANAGE','BOOKING_VIEW','BOOKING_EDIT','BOOKING_WORKFLOW_TRANSITION','PAYMENT_REVIEW_COORDINATOR','PAYMENT_REVIEW_FINANCE','MASTER_DATA_MANAGE','WORKSPACE_MANAGE'];
const STRICT_AUTH_MODE = process.env.STRICT_AUTH_MODE !== '0';
const AUTH_FALLBACK_ALLOWLIST = new Set(['/api/health', '/health', '/api/meta/permission-rollout-report']);

function normalizePermissionHint(value) {
  return String(value || '').trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toUpperCase();
}

function inferPermissionRole(user) {
  if (!user) return null;
  if (user.permissionRole && PERMISSION_ROLE_MAP[user.permissionRole]) return user.permissionRole;
  const titleHint = normalizePermissionHint(user.title);
  if (!titleHint) return null;
  const isRaPtLike = titleHint.includes('ASSISTANT MANAGER')
    || titleHint.includes('REPORTING ASSISTANT')
    || titleHint.includes('RA PT')
    || titleHint.includes('RA/PT')
    || titleHint.includes('RAPT');
  return isRaPtLike ? 'OPS_EDITOR' : null;
}

function buildPermissionBreakdown(user) {
  if (!user) return [];
  const legacySet = new Set(ROLE_PERMISSION_MAP[user.role] || []);
  const inferredPermissionRole = inferPermissionRole(user);
  const permissionRoleSet = new Set(PERMISSION_ROLE_MAP[inferredPermissionRole] || []);
  const explicitMap = new Map();
  for (const grant of user.permissionGrants || []) {
    explicitMap.set(grant.permission, {
      permission: grant.permission,
      granted: Boolean(grant.granted),
      note: grant.note || null,
      scope: grant.scope || 'GLOBAL',
      createdAt: grant.createdAt || null,
      updatedAt: grant.updatedAt || null,
    });
  }
  return APP_PERMISSIONS.map((permission) => {
    const explicit = explicitMap.get(permission) || null;
    const effective = explicit ? explicit.granted : (legacySet.has(permission) || permissionRoleSet.has(permission));
    return {
      permission,
      sources: {
        legacyRole: legacySet.has(permission),
        permissionRole: permissionRoleSet.has(permission),
        explicitGrant: explicit,
        inferredPermissionRole,
      },
      effective,
    };
  }).sort((a, b) => a.permission.localeCompare(b.permission));
}

async function resolveUserPermissions({ organizationId, userId }) {
  if (!organizationId || !userId) return new Set();
  const user = await prisma.user.findFirst({
    where: { id: userId, organizationId },
    select: {
      id: true,
      role: true,
      permissionRole: true,
      title: true,
      permissionGrants: { select: { permission: true, granted: true } },
    },
  });
  if (!user) return new Set();
  return new Set(buildPermissionBreakdown(user).filter((item) => item.effective).map((item) => item.permission));
}

async function requirePermission(req, res, permission) {
  const organizationId = getOrganizationId(req);
  const userId = getUserId(req);
  const auth = getAuthContext(req);
  const requestId = req.requestId || null;
  const pathname = req.url || null;
  res.__requiredPermission = permission;
  if (!organizationId) {
    res.__authMode = 'missing-org';
    recordPermissionFailure({ outcome: 'missing-org', method: req.method, pathname: String(pathname || '').split('?')[0], userId, organizationId: null, permission, requestId });
    console.warn(JSON.stringify({ level: 'warn', kind: 'permission_check', outcome: 'missing-org', permission, organizationId: null, userId, pathname, requestId }));
    error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context.');
    return false;
  }
  if (!userId) {
    const barePathname = String(pathname || '').split('?')[0];
    if (STRICT_AUTH_MODE && !AUTH_FALLBACK_ALLOWLIST.has(barePathname)) {
      res.__authMode = 'missing-user-strict';
      recordPermissionFailure({ outcome: 'missing-user-strict', method: req.method, pathname: barePathname, userId: null, organizationId, permission, requestId });
      console.warn(JSON.stringify({ level: 'warn', kind: 'permission_check', outcome: 'missing-user-strict', permission, organizationId, userId: null, pathname: barePathname, requestId }));
      error(res, 401, 'AUTH_CONTEXT_MISSING', 'Missing user context. Authenticate or supply x-user-id.', { permission });
      return false;
    }
    res.__authMode = 'fallback-no-user';
    console.warn(JSON.stringify({ level: 'warn', kind: 'permission_check', outcome: 'fallback-no-user', permission, organizationId, userId: null, pathname: barePathname, requestId }));
    return true;
  }
  const perms = await resolveUserPermissions({ organizationId, userId });
  if (!perms.has(permission)) {
    res.__authMode = 'denied';
    recordPermissionFailure({ outcome: 'denied', method: req.method, pathname: String(pathname || '').split('?')[0], userId, organizationId, permission, requestId });
    console.warn(JSON.stringify({ level: 'warn', kind: 'permission_check', outcome: 'denied', permission, organizationId, userId, pathname, requestId }));
    error(res, 403, 'PERMISSION_DENIED', `Missing permission: ${permission}`, { permission });
    return false;
  }
  res.__authMode = auth.usesDefaultUser ? 'default-user' : 'strict';
  console.log(JSON.stringify({ level: 'info', kind: 'permission_check', outcome: 'allowed', permission, organizationId, userId, pathname, requestId, usesDefaultUser: auth.usesDefaultUser }));
  return true;
}

module.exports = {
  APP_PERMISSIONS,
  PERMISSION_ROLE_MAP,
  ROLE_PERMISSION_MAP,
  buildPermissionBreakdown,
  resolveUserPermissions,
  requirePermission,
};
