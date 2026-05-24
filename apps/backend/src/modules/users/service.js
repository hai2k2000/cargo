const { prisma } = require('../../lib/prisma');
const { resolveUserPermissions, buildPermissionBreakdown } = require('../../lib/permissions');

const USER_ROLE_VALUES = new Set(['ADMIN', 'MANAGER', 'COORDINATOR', 'FINANCE', 'INSPECTOR_PORTAL_USER']);
const USER_STATUS_VALUES = new Set(['ACTIVE', 'INVITED', 'DISABLED']);
const PERMISSION_ROLE_VALUES = new Set(['SUPER_ADMIN', 'OPS_ADMIN', 'OPS_EDITOR', 'OPS_VIEWER', 'FINANCE_ADMIN', 'FINANCE_REVIEWER', 'INSPECTOR_PORTAL']);
const PRACTICAL_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

function normalizeText(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function failValidation(message, details = null) {
  const err = new Error(message);
  err.code = 'VALIDATION_ERROR';
  err.details = details;
  throw err;
}

function validateUserProfileUpdate(existing, payload = {}) {
  const errors = {};
  const next = {};

  if (payload.fullName !== undefined) {
    if (typeof payload.fullName !== 'string') {
      errors.fullName = ['Full name is required.'];
    } else {
      const fullName = normalizeText(payload.fullName);
      if (!fullName) errors.fullName = ['Full name is required.'];
      else next.fullName = fullName;
    }
  }

  if (payload.email !== undefined) {
    if (typeof payload.email !== 'string') {
      errors.email = ['Email is required.'];
    } else {
      const email = String(payload.email || '').trim().toLowerCase();
      if (!email) errors.email = ['Email is required.'];
      else if (!PRACTICAL_EMAIL_RE.test(email)) errors.email = ['Email format looks invalid.'];
      else next.email = email;
    }
  }

  if (payload.phone !== undefined) next.phone = normalizeText(payload.phone) || null;
  if (payload.title !== undefined) next.title = normalizeText(payload.title) || null;

  if (payload.status !== undefined) {
    const status = normalizeText(payload.status).toUpperCase();
    if (!USER_STATUS_VALUES.has(status)) errors.status = [`Status must be one of: ${Array.from(USER_STATUS_VALUES).join(', ')}.`];
    else next.status = status;
  }

  if (payload.permissionRole !== undefined) {
    const rawPermissionRole = payload.permissionRole === null ? null : normalizeText(payload.permissionRole).toUpperCase();
    if (rawPermissionRole === null || rawPermissionRole === '') next.permissionRole = null;
    else if (!PERMISSION_ROLE_VALUES.has(rawPermissionRole)) errors.permissionRole = [`Permission role must be one of: ${Array.from(PERMISSION_ROLE_VALUES).join(', ')}, or empty.`];
    else next.permissionRole = rawPermissionRole;
  }

  if (payload.role !== undefined) {
    const rawRole = normalizeText(payload.role).toUpperCase();
    if (!rawRole) {
      if (existing?.role) errors.role = ['Legacy role cannot be blank.'];
      else next.role = null;
    } else if (!USER_ROLE_VALUES.has(rawRole)) {
      errors.role = [`Legacy role must be one of: ${Array.from(USER_ROLE_VALUES).join(', ')}.`];
    } else {
      next.role = rawRole;
    }
  }

  if (Object.keys(errors).length) {
    failValidation('User profile validation failed.', { errors });
  }

  return next;
}

async function listUsers({ organizationId, role, status, search, page, pageSize, skip }) {
  const where = {
    organizationId,
    ...(role ? { role } : {}),
    ...(status ? { status } : {}),
    ...(search ? {
      OR: [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
      ],
    } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ fullName: 'asc' }, { createdAt: 'asc' }],
      skip,
      take: pageSize,
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        permissionRole: true,
        status: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        permissionGrants: { select: { id: true, permission: true, granted: true, scope: true, note: true, createdAt: true, updatedAt: true } },
      },
    }),
  ]);

  return {
    items,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(Math.ceil(total / pageSize), 1),
    },
  };
}

function serializeActivityLog(log) {
  return {
    id: log.id,
    entityType: log.entityType,
    entityId: log.entityId,
    action: log.action,
    actorUserId: log.actorUserId,
    oldDataJson: log.oldDataJson,
    newDataJson: log.newDataJson,
    metadataJson: log.metadataJson,
    createdAt: log.createdAt,
    actorUser: log.actorUser,
  };
}

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function extractChangedFields(log) {
  const oldData = isPlainObject(log?.oldDataJson) ? log.oldDataJson : {};
  const newData = isPlainObject(log?.newDataJson) ? log.newDataJson : {};
  const keys = Array.from(new Set([...Object.keys(oldData), ...Object.keys(newData)]));
  const diffFields = keys.filter((key) => JSON.stringify(oldData[key] ?? null) !== JSON.stringify(newData[key] ?? null));
  if (diffFields.length) return diffFields;
  const metadataFields = Array.isArray(log?.metadataJson?.updatedFields) ? log.metadataJson.updatedFields.filter(Boolean) : [];
  if (metadataFields.length) return Array.from(new Set(metadataFields));
  return [];
}

function buildUserActivitySummary(logs = []) {
  const actionCounts = logs.reduce((acc, log) => {
    acc[log.action] = (acc[log.action] || 0) + 1;
    return acc;
  }, {});
  const changedFieldCounts = logs.reduce((acc, log) => {
    extractChangedFields(log).forEach((field) => {
      acc[field] = (acc[field] || 0) + 1;
    });
    return acc;
  }, {});
  return {
    total: logs.length,
    latestAt: logs[0]?.createdAt || null,
    latestActor: logs[0]?.actorUser || null,
    actions: actionCounts,
    changedFields: changedFieldCounts,
  };
}

async function getUserPermissionDetail({ organizationId, userId }) {
  const user = await prisma.user.findFirst({
    where: { id: userId, organizationId },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      permissionRole: true,
      status: true,
      title: true,
      createdAt: true,
      updatedAt: true,
      permissionGrants: { select: { id: true, permission: true, granted: true, scope: true, note: true, createdAt: true, updatedAt: true }, orderBy: [{ permission: 'asc' }, { createdAt: 'asc' }] },
    },
  });
  if (!user) {
    const err = new Error('User not found.');
    err.code = 'USER_NOT_FOUND';
    throw err;
  }
  const [effectivePermissions, permissionActivityLogs] = await Promise.all([
    resolveUserPermissions({ organizationId, userId }),
    prisma.activityLog.findMany({
      where: { organizationId, entityType: 'USER', entityId: userId },
      orderBy: [{ createdAt: 'desc' }],
      take: 50,
      select: {
        id: true,
        entityType: true,
        entityId: true,
        action: true,
        actorUserId: true,
        oldDataJson: true,
        newDataJson: true,
        metadataJson: true,
        createdAt: true,
        actorUser: { select: { id: true, fullName: true, email: true } },
      },
    }).catch(() => []),
  ]);
  return {
    ...user,
    effectivePermissions: Array.from(effectivePermissions).sort(),
    permissionBreakdown: buildPermissionBreakdown(user),
    permissionActivityLogs: permissionActivityLogs.map(serializeActivityLog),
  };
}

async function getUserById({ organizationId, userId }) {
  const [user, recentUserActivityRaw] = await Promise.all([
    prisma.user.findFirst({
      where: { id: userId, organizationId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        permissionRole: true,
        status: true,
        title: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.activityLog.findMany({
      where: { organizationId, entityType: 'USER', entityId: userId },
      orderBy: [{ createdAt: 'desc' }],
      take: 20,
      select: {
        id: true,
        entityType: true,
        entityId: true,
        action: true,
        actorUserId: true,
        oldDataJson: true,
        newDataJson: true,
        metadataJson: true,
        createdAt: true,
        actorUser: { select: { id: true, fullName: true, email: true } },
      },
    }).catch(() => []),
  ]);
  if (!user) {
    const err = new Error('User not found.');
    err.code = 'USER_NOT_FOUND';
    throw err;
  }
  const recentUserActivity = recentUserActivityRaw.map((log) => ({
    ...serializeActivityLog(log),
    changedFields: extractChangedFields(log),
  }));
  return {
    ...user,
    recentUserActivity,
    userActivitySummary: buildUserActivitySummary(recentUserActivity),
  };
}

async function recordUserPermissionActivity(tx, { organizationId, userId, actorUserId, action, oldDataJson = null, newDataJson = null, metadataJson = null }) {
  try {
    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'USER',
        entityId: userId,
        action,
        actorUserId: actorUserId || null,
        oldDataJson,
        newDataJson,
        metadataJson,
      },
    });
  } catch (err) {
    if (err?.name === 'PrismaClientValidationError' || String(err?.message || '').includes('Expected ActivityEntityType')) {
      console.warn('[permissions-admin] Skipping USER activity log write because Prisma client enum is not synced yet. Apply migration + regenerate/redeploy Prisma client to enable USER activity logs.');
      return;
    }
    throw err;
  }
}

async function updateUserPermissionRole({ organizationId, userId, permissionRole, actorUserId = null }) {
  const existing = await prisma.user.findFirst({
    where: { id: userId, organizationId },
    select: { id: true, permissionRole: true, role: true, email: true, fullName: true },
  });
  if (!existing) {
    const e = new Error('User not found.');
    e.code = 'USER_NOT_FOUND';
    throw e;
  }
  await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: userId },
      data: { permissionRole: permissionRole || null },
      select: { id: true, permissionRole: true, role: true, email: true, fullName: true },
    });
    await recordUserPermissionActivity(tx, {
      organizationId,
      userId,
      actorUserId,
      action: 'USER_PERMISSION_ROLE_UPDATED',
      oldDataJson: { permissionRole: existing.permissionRole || null },
      newDataJson: { permissionRole: updated.permissionRole || null },
      metadataJson: { role: existing.role || null, email: existing.email || null, fullName: existing.fullName || null },
    });
  });
  return getUserPermissionDetail({ organizationId, userId });
}

async function updateUserProfile({ organizationId, userId, payload, actorUserId = null }) {
  const existing = await getUserById({ organizationId, userId });
  const validated = validateUserProfileUpdate(existing, payload);
  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.user.update({
      where: { id: userId },
      data: {
        ...(validated.fullName !== undefined ? { fullName: validated.fullName, normalizedFullName: normalizeText(validated.fullName).toLowerCase() || null } : {}),
        ...(validated.email !== undefined ? { email: validated.email } : {}),
        ...(validated.phone !== undefined ? { phone: validated.phone } : {}),
        ...(validated.title !== undefined ? { title: validated.title } : {}),
        ...(validated.role !== undefined ? { role: validated.role } : {}),
        ...(validated.status !== undefined ? { status: validated.status } : {}),
        ...(validated.permissionRole !== undefined ? { permissionRole: validated.permissionRole } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        permissionRole: true,
        status: true,
        title: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    await recordUserPermissionActivity(tx, {
      organizationId,
      userId,
      actorUserId,
      action: 'USER_PROFILE_UPDATED',
      oldDataJson: {
        fullName: existing.fullName || null,
        email: existing.email || null,
        phone: existing.phone || null,
        title: existing.title || null,
        role: existing.role || null,
        status: existing.status || null,
        permissionRole: existing.permissionRole || null,
      },
      newDataJson: {
        fullName: next.fullName || null,
        email: next.email || null,
        phone: next.phone || null,
        title: next.title || null,
        role: next.role || null,
        status: next.status || null,
        permissionRole: next.permissionRole || null,
      },
      metadataJson: { email: next.email || null, fullName: next.fullName || null, updatedFields: Object.keys(validated || {}) },
    });
    return next;
  });
  return updated;
}

async function upsertUserPermissionGrant({ organizationId, userId, permission, granted = true, note = null, actorUserId = null }) {
  const existingUser = await prisma.user.findFirst({
    where: { id: userId, organizationId },
    select: {
      id: true,
      permissionGrants: {
        where: { permission, scope: 'GLOBAL' },
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
        take: 1,
        select: { permission: true, granted: true, note: true, scope: true, createdAt: true, updatedAt: true },
      },
    },
  });
  if (!existingUser) {
    const e = new Error('User not found.');
    e.code = 'USER_NOT_FOUND';
    throw e;
  }
  const previous = existingUser.permissionGrants[0] || null;
  await prisma.$transaction(async (tx) => {
    const grant = await tx.userPermissionGrant.upsert({
      where: { organizationId_userId_permission_scope: { organizationId, userId, permission, scope: 'GLOBAL' } },
      create: { organizationId, userId, permission, granted: granted !== false, scope: 'GLOBAL', note },
      update: { granted: granted !== false, note },
      select: { permission: true, granted: true, note: true, scope: true, createdAt: true, updatedAt: true },
    }).catch((err) => {
      if (err.code === 'P2003' || err.code === 'P2025') {
        const e = new Error('User not found.');
        e.code = 'USER_NOT_FOUND';
        throw e;
      }
      throw err;
    });
    await recordUserPermissionActivity(tx, {
      organizationId,
      userId,
      actorUserId,
      action: previous ? 'USER_PERMISSION_GRANT_UPSERTED' : 'USER_PERMISSION_GRANT_CREATED',
      oldDataJson: previous,
      newDataJson: grant,
      metadataJson: { permission, scope: 'GLOBAL' },
    });
  });
  return getUserPermissionDetail({ organizationId, userId });
}

async function removeUserPermissionGrant({ organizationId, userId, permission, actorUserId = null }) {
  const existingUser = await prisma.user.findFirst({
    where: { id: userId, organizationId },
    select: {
      id: true,
      permissionGrants: {
        where: { permission, scope: 'GLOBAL' },
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
        take: 1,
        select: { permission: true, granted: true, note: true, scope: true, createdAt: true, updatedAt: true },
      },
    },
  });
  if (!existingUser) {
    const e = new Error('User not found.');
    e.code = 'USER_NOT_FOUND';
    throw e;
  }
  const previous = existingUser.permissionGrants[0] || null;
  await prisma.$transaction(async (tx) => {
    await tx.userPermissionGrant.deleteMany({ where: { organizationId, userId, permission, scope: 'GLOBAL' } });
    if (previous) {
      await recordUserPermissionActivity(tx, {
        organizationId,
        userId,
        actorUserId,
        action: 'USER_PERMISSION_GRANT_DELETED',
        oldDataJson: previous,
        newDataJson: null,
        metadataJson: { permission, scope: 'GLOBAL' },
      });
    }
  });
  return getUserPermissionDetail({ organizationId, userId });
}

module.exports = {
  listUsers,
  getUserById,
  getUserPermissionDetail,
  updateUserProfile,
  updateUserPermissionRole,
  upsertUserPermissionGrant,
  removeUserPermissionGrant,
};
