const { prisma } = require('../../lib/prisma');
const { validateCreateBoardViewInput, validateUpdateBoardViewInput } = require('./validation');

async function listBoardViews({ organizationId, boardType, actorUserId }) {
  return prisma.boardView.findMany({
    where: {
      organizationId,
      boardType,
      OR: [
        { visibility: 'SYSTEM' },
        { visibility: 'SHARED' },
        { visibility: 'PERSONAL', ownerUserId: actorUserId || null },
      ],
    },
    orderBy: [{ visibility: 'asc' }, { createdAt: 'asc' }],
  });
}

async function unsetExistingDefault({ organizationId, boardType, actorUserId }) {
  await prisma.boardView.updateMany({
    where: {
      organizationId,
      boardType,
      isDefault: true,
      OR: [
        { visibility: 'PERSONAL', ownerUserId: actorUserId || null },
        { visibility: 'SYSTEM' },
      ],
    },
    data: { isDefault: false },
  });
}

async function createBoardView({ organizationId, actorUserId, input }) {
  const normalized = validateCreateBoardViewInput(input);
  if (normalized.isDefault) {
    await unsetExistingDefault({ organizationId, boardType: normalized.boardType, actorUserId });
  }
  return prisma.boardView.create({
    data: {
      organizationId,
      boardType: normalized.boardType,
      name: normalized.name,
      visibility: normalized.visibility,
      ownerUserId: normalized.visibility === 'PERSONAL' ? (actorUserId || null) : null,
      isDefault: normalized.isDefault,
      stateJson: normalized.state,
    },
  });
}

async function updateBoardView({ organizationId, actorUserId, boardViewId, input }) {
  const existing = await prisma.boardView.findFirst({ where: { id: boardViewId, organizationId } });
  if (!existing) {
    const err = new Error('BOARD_VIEW_NOT_FOUND');
    err.code = 'BOARD_VIEW_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }
  const normalized = validateUpdateBoardViewInput({ ...input, boardType: existing.boardType });
  if (normalized.isDefault) {
    await unsetExistingDefault({ organizationId, boardType: existing.boardType, actorUserId });
  }
  return prisma.boardView.update({
    where: { id: existing.id },
    data: {
      name: normalized.name,
      visibility: normalized.visibility,
      ownerUserId: normalized.visibility === 'PERSONAL' ? (actorUserId || existing.ownerUserId || null) : null,
      isDefault: normalized.isDefault,
      stateJson: normalized.state,
    },
  });
}

async function deleteBoardView({ organizationId, boardViewId }) {
  const existing = await prisma.boardView.findFirst({ where: { id: boardViewId, organizationId } });
  if (!existing) {
    const err = new Error('BOARD_VIEW_NOT_FOUND');
    err.code = 'BOARD_VIEW_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }
  await prisma.boardView.delete({ where: { id: existing.id } });
  return { id: boardViewId, deleted: true };
}

async function setDefaultBoardView({ organizationId, actorUserId, boardViewId }) {
  const existing = await prisma.boardView.findFirst({ where: { id: boardViewId, organizationId } });
  if (!existing) {
    const err = new Error('BOARD_VIEW_NOT_FOUND');
    err.code = 'BOARD_VIEW_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }
  await unsetExistingDefault({ organizationId, boardType: existing.boardType, actorUserId });
  return prisma.boardView.update({ where: { id: existing.id }, data: { isDefault: true } });
}

module.exports = {
  listBoardViews,
  createBoardView,
  updateBoardView,
  deleteBoardView,
  setDefaultBoardView,
};
