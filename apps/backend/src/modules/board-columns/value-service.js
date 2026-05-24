const { prisma } = require('../../lib/prisma');

async function setBoardRecordCustomValue({ organizationId, actorUserId, bookingJobId, columnKey, value }) {
  const column = await prisma.boardColumnDefinition.findUnique({
    where: {
      organizationId_boardType_key: {
        organizationId,
        boardType: 'OPERATIONS',
        key: columnKey,
      },
    },
  });

  if (!column) {
    const err = new Error('BOARD_COLUMN_NOT_FOUND');
    err.code = 'BOARD_COLUMN_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  return prisma.boardRecordCustomValue.upsert({
    where: {
      organizationId_bookingJobId_columnDefinitionId: {
        organizationId,
        bookingJobId,
        columnDefinitionId: column.id,
      },
    },
    update: {
      valueJson: value,
      createdByUserId: actorUserId || null,
    },
    create: {
      organizationId,
      bookingJobId,
      columnDefinitionId: column.id,
      valueJson: value,
      createdByUserId: actorUserId || null,
    },
    include: {
      columnDefinition: true,
    },
  });
}

async function listBoardRecordCustomValuesByBookingIds({ organizationId, bookingJobIds }) {
  if (!bookingJobIds.length) return [];
  return prisma.boardRecordCustomValue.findMany({
    where: {
      organizationId,
      bookingJobId: { in: bookingJobIds },
    },
    include: {
      columnDefinition: true,
    },
  });
}

module.exports = {
  setBoardRecordCustomValue,
  listBoardRecordCustomValuesByBookingIds,
};
