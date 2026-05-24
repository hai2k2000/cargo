const { prisma } = require('../../lib/prisma');

const SETTING_KEY = 'OPERATIONS_WORKSPACE_MENU_V1';

function normalizeConfig(input = {}, clients = []) {
  const clientMap = new Map(clients.map((client) => [client.id, client]));
  const groupsInput = Array.isArray(input.groups) ? input.groups : [];
  const groups = groupsInput.map((group, index) => {
    const clientIds = Array.isArray(group.clientIds) ? group.clientIds.filter((id) => clientMap.has(id)) : [];
    return {
      id: group.id || `group-${index + 1}`,
      label: group.label || `Workspace ${index + 1}`,
      color: group.color || null,
      clientIds,
    };
  });

  const assigned = new Set(groups.flatMap((group) => group.clientIds));
  const unassigned = clients.filter((client) => !assigned.has(client.id)).map((client) => client.id);
  if (unassigned.length) {
    groups.push({ id: 'unassigned', label: 'Unassigned', color: null, clientIds: unassigned });
  }

  return {
    groups,
    updatedAt: input.updatedAt || null,
  };
}

async function listWorkspaceMenu({ organizationId }) {
  const [setting, clients] = await Promise.all([
    prisma.systemSetting.findUnique({
      where: {
        organizationId_settingKey: {
          organizationId,
          settingKey: SETTING_KEY,
        },
      },
      select: { settingValueJson: true, updatedAt: true },
    }),
    prisma.client.findMany({
      where: { organizationId, status: 'ACTIVE' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true, country: true, status: true },
    }),
  ]);

  const normalized = normalizeConfig(setting?.settingValueJson || {}, clients);
  return {
    settingKey: SETTING_KEY,
    groups: normalized.groups.map((group) => ({
      ...group,
      clients: group.clientIds.map((id) => clients.find((client) => client.id === id)).filter(Boolean),
    })),
    updatedAt: setting?.updatedAt || null,
  };
}

async function updateWorkspaceMenu({ organizationId, payload, actorUserId = null }) {
  const clients = await prisma.client.findMany({
    where: { organizationId },
    select: { id: true, name: true, code: true, country: true, status: true },
    orderBy: { name: 'asc' },
  });
  const normalized = normalizeConfig(payload || {}, clients);
  const previousSetting = await prisma.systemSetting.findUnique({
    where: {
      organizationId_settingKey: {
        organizationId,
        settingKey: SETTING_KEY,
      },
    },
    select: { settingValueJson: true },
  });
  const saved = await prisma.$transaction(async (tx) => {
    const savedSetting = await tx.systemSetting.upsert({
      where: {
        organizationId_settingKey: {
          organizationId,
          settingKey: SETTING_KEY,
        },
      },
      update: {
        settingValueJson: {
          groups: normalized.groups.map((group) => ({
            id: group.id,
            label: group.label,
            color: group.color,
            clientIds: group.clientIds,
          })),
          updatedAt: new Date().toISOString(),
        },
      },
      create: {
        organizationId,
        settingKey: SETTING_KEY,
        settingValueJson: {
          groups: normalized.groups.map((group) => ({
            id: group.id,
            label: group.label,
            color: group.color,
            clientIds: group.clientIds,
          })),
          updatedAt: new Date().toISOString(),
        },
      },
      select: { updatedAt: true },
    });
    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'SYSTEM_SETTING',
        entityId: SETTING_KEY,
        action: 'WORKSPACE_MENU_UPDATED',
        actorUserId,
        oldDataJson: previousSetting?.settingValueJson || null,
        newDataJson: {
          groups: normalized.groups.map((group) => ({
            id: group.id,
            label: group.label,
            color: group.color,
            clientIds: group.clientIds,
          })),
        },
        metadataJson: { settingKey: SETTING_KEY, scope: 'organization', scopeId: organizationId },
      },
    });
    return savedSetting;
  });

  return {
    settingKey: SETTING_KEY,
    groups: normalized.groups.map((group) => ({
      ...group,
      clients: group.clientIds.map((id) => clients.find((client) => client.id === id)).filter(Boolean),
    })),
    updatedAt: saved.updatedAt,
  };
}

module.exports = {
  listWorkspaceMenu,
  updateWorkspaceMenu,
  SETTING_KEY,
};
