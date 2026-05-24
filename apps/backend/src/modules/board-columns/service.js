const { prisma } = require('../../lib/prisma');
const { validateCreateBoardColumnInput } = require('./validation');

async function listBoardColumnDefinitions({ organizationId, boardType, includeArchived = false }) {
  return prisma.boardColumnDefinition.findMany({
    where: { organizationId, boardType, ...(includeArchived ? {} : { isArchived: false }) },
    orderBy: [{ createdAt: 'asc' }],
  });
}

async function ensureBoardColumnKeyUnique({ organizationId, boardType, key }) {
  const existing = await prisma.boardColumnDefinition.findUnique({
    where: {
      organizationId_boardType_key: {
        organizationId,
        boardType,
        key,
      },
    },
    select: { id: true },
  });

  if (existing) {
    const err = new Error('BOARD_COLUMN_KEY_EXISTS');
    err.code = 'BOARD_COLUMN_KEY_EXISTS';
    err.statusCode = 409;
    err.details = { errors: { key: ['A column with this key already exists on this board.'] } };
    throw err;
  }
}

async function createBoardColumnDefinition({ organizationId, actorUserId, input }) {
  const normalized = validateCreateBoardColumnInput(input);
  const boardType = String(input.boardType || 'OPERATIONS').trim().toUpperCase();

  await ensureBoardColumnKeyUnique({ organizationId, boardType, key: normalized.key });

  const created = await prisma.boardColumnDefinition.create({
    data: {
      organizationId,
      boardType,
      key: normalized.key,
      label: normalized.name,
      description: normalized.description,
      type: normalized.type,
      layer: 'CUSTOM',
      scope: normalized.scope,
      required: normalized.behavior.required,
      readonly: normalized.behavior.readonly,
      defaultVisibility: normalized.behavior.defaultVisibility,
      sortable: normalized.behavior.sortable,
      filterable: normalized.behavior.filterable,
      hiddenByDefault: normalized.behavior.hiddenByDefault,
      appliesToClientIdsJson: normalized.appliesTo.clientIds,
      appliesToRequestTypesJson: normalized.appliesTo.requestTypes,
      optionsJson: normalized.settings.options || null,
      validationJson: normalized.settings.validation || null,
      settingsJson: normalized.settings,
      createdByUserId: actorUserId || null,
    },
  });

  return {
    ...created,
    warnings: normalized.warnings,
  };
}

async function updateBoardColumnDefinition({ organizationId, actorUserId, columnKey, input }) {
  const existing = await prisma.boardColumnDefinition.findUnique({
    where: {
      organizationId_boardType_key: {
        organizationId,
        boardType: 'OPERATIONS',
        key: columnKey,
      },
    },
  });

  if (!existing) {
    const err = new Error('BOARD_COLUMN_NOT_FOUND');
    err.code = 'BOARD_COLUMN_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const normalized = validateCreateBoardColumnInput({ ...input, key: columnKey, type: existing.type, boardType: existing.boardType });
  const updated = await prisma.boardColumnDefinition.update({
    where: { id: existing.id },
    data: {
      label: normalized.name,
      description: normalized.description,
      scope: normalized.scope,
      required: normalized.behavior.required,
      readonly: normalized.behavior.readonly,
      defaultVisibility: normalized.behavior.defaultVisibility,
      sortable: normalized.behavior.sortable,
      filterable: normalized.behavior.filterable,
      hiddenByDefault: normalized.behavior.hiddenByDefault,
      appliesToClientIdsJson: normalized.appliesTo.clientIds,
      appliesToRequestTypesJson: normalized.appliesTo.requestTypes,
      optionsJson: normalized.settings.options || null,
      validationJson: normalized.settings.validation || null,
      settingsJson: normalized.settings,
      createdByUserId: actorUserId || existing.createdByUserId,
    },
  });

  return {
    ...updated,
    warnings: normalized.warnings,
  };
}

async function archiveBoardColumnDefinition({ organizationId, columnKey }) {
  const existing = await prisma.boardColumnDefinition.findUnique({
    where: {
      organizationId_boardType_key: {
        organizationId,
        boardType: 'OPERATIONS',
        key: columnKey,
      },
    },
  });

  if (!existing) {
    const err = new Error('BOARD_COLUMN_NOT_FOUND');
    err.code = 'BOARD_COLUMN_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  return prisma.boardColumnDefinition.update({
    where: { id: existing.id },
    data: {
      isArchived: true,
      archivedAt: new Date(),
      defaultVisibility: false,
      hiddenByDefault: true,
    },
  });
}

module.exports = {
  listBoardColumnDefinitions,
  ensureBoardColumnKeyUnique,
  createBoardColumnDefinition,
  updateBoardColumnDefinition,
  archiveBoardColumnDefinition,
};
