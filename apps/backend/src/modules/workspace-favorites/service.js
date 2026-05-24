const { prisma } = require('../../lib/prisma');

const SETTING_KEY = 'OPERATIONS_WORKSPACE_FAVORITES_V1';

async function listWorkspaceFavorites({ organizationId }) {
  const setting = await prisma.systemSetting.findUnique({
    where: {
      organizationId_settingKey: {
        organizationId,
        settingKey: SETTING_KEY,
      },
    },
    select: { settingValueJson: true, updatedAt: true },
  });
  const pins = Array.isArray(setting?.settingValueJson?.pins) ? setting.settingValueJson.pins : [];
  return { settingKey: SETTING_KEY, pins, updatedAt: setting?.updatedAt || null };
}

async function updateWorkspaceFavorites({ organizationId, payload, actorUserId = null }) {
  const pins = Array.isArray(payload?.pins) ? Array.from(new Set(payload.pins.filter(Boolean))) : [];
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
      update: { settingValueJson: { pins } },
      create: { organizationId, settingKey: SETTING_KEY, settingValueJson: { pins } },
      select: { updatedAt: true },
    });
    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'SYSTEM_SETTING',
        entityId: SETTING_KEY,
        action: 'WORKSPACE_FAVORITES_UPDATED',
        actorUserId,
        oldDataJson: previousSetting?.settingValueJson || null,
        newDataJson: { pins },
        metadataJson: { settingKey: SETTING_KEY, scope: 'organization', scopeId: organizationId },
      },
    });
    return savedSetting;
  });
  return { settingKey: SETTING_KEY, pins, updatedAt: saved.updatedAt };
}

module.exports = { listWorkspaceFavorites, updateWorkspaceFavorites, SETTING_KEY };
