const { prisma } = require('../../lib/prisma');

const SETTING_KEYS = ['OPERATIONS_WORKSPACE_MENU_V1', 'OPERATIONS_WORKSPACE_FAVORITES_V1'];

async function listWorkspaceSettingHistory({ organizationId, take = 20 }) {
  const rows = await prisma.activityLog.findMany({
    where: {
      organizationId,
      entityType: 'SYSTEM_SETTING',
      entityId: { in: SETTING_KEYS },
      action: { in: ['WORKSPACE_MENU_UPDATED', 'WORKSPACE_FAVORITES_UPDATED'] },
    },
    orderBy: { createdAt: 'desc' },
    take,
    select: {
      id: true,
      entityId: true,
      action: true,
      actorUserId: true,
      oldDataJson: true,
      newDataJson: true,
      metadataJson: true,
      createdAt: true,
      actorUser: { select: { id: true, fullName: true, email: true } },
    },
  });

  return {
    items: rows.map((row) => ({
      id: row.id,
      entityId: row.entityId,
      action: row.action,
      actorUserId: row.actorUserId,
      actor: row.actorUser ? { id: row.actorUser.id, fullName: row.actorUser.fullName, email: row.actorUser.email } : null,
      oldData: row.oldDataJson || null,
      newData: row.newDataJson || null,
      metadata: row.metadataJson || null,
      createdAt: row.createdAt,
    })),
  };
}

module.exports = { listWorkspaceSettingHistory };
