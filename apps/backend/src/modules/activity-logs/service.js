const { prisma } = require('../../lib/prisma');

async function listActivityLogs({ organizationId, entityType, entityId, page, pageSize, skip }) {
  const where = { organizationId, entityType, entityId };

  const [total, items] = await Promise.all([
    prisma.activityLog.count({ where }),
    prisma.activityLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: pageSize,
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
        actorUser: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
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

module.exports = { listActivityLogs };
