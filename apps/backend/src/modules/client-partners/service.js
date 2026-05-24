const { prisma } = require('../../lib/prisma');

function buildPartnerWhere({ organizationId, clientId, partnerType, status, search }) {
  return {
    organizationId,
    ...(clientId ? { clientId } : {}),
    ...(partnerType ? { partnerType } : {}),
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { companyName: { contains: search, mode: 'insensitive' } },
            { contactPerson: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
            { address: { contains: search, mode: 'insensitive' } },
            { city: { contains: search, mode: 'insensitive' } },
            { country: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

const partnerSelect = {
  id: true,
  clientId: true,
  partnerType: true,
  companyName: true,
  contactPerson: true,
  phone: true,
  email: true,
  address: true,
  country: true,
  city: true,
  notes: true,
  status: true,
  client: { select: { id: true, name: true, code: true } },
  _count: { select: { locations: true, bookingJobs: true } },
  createdAt: true,
  updatedAt: true,
};

async function ensureClientExists({ organizationId, clientId }) {
  const client = await prisma.client.findFirst({
    where: { id: clientId, organizationId },
    select: { id: true },
  });

  if (!client) {
    const err = new Error('Client not found.');
    err.code = 'CLIENT_NOT_FOUND';
    throw err;
  }
}

async function listClientPartners({ organizationId, clientId, partnerType, status, search, page, pageSize, skip }) {
  const where = buildPartnerWhere({ organizationId, clientId, partnerType, status, search });

  const [total, items] = await Promise.all([
    prisma.clientPartner.count({ where }),
    prisma.clientPartner.findMany({
      where,
      orderBy: [{ status: 'asc' }, { companyName: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: pageSize,
      select: partnerSelect,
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

async function getClientPartnerById({ organizationId, partnerId }) {
  const partner = await prisma.clientPartner.findFirst({
    where: { id: partnerId, organizationId },
    select: partnerSelect,
  });

  if (!partner) {
    const err = new Error('Client partner not found.');
    err.code = 'CLIENT_PARTNER_NOT_FOUND';
    throw err;
  }

  return partner;
}

async function createClientPartner({ organizationId, payload }) {
  await ensureClientExists({ organizationId, clientId: payload.clientId });

  return prisma.$transaction(async (tx) => {
    const created = await tx.clientPartner.create({
      data: {
        organizationId,
        clientId: payload.clientId,
        partnerType: payload.partnerType,
        companyName: payload.companyName,
        contactPerson: payload.contactPerson || null,
        phone: payload.phone || null,
        email: payload.email || null,
        address: payload.address || null,
        country: payload.country || null,
        city: payload.city || null,
        notes: payload.notes || null,
        status: payload.status || 'ACTIVE',
      },
      select: partnerSelect,
    });
    try {
      await tx.activityLog.create({
        data: {
          organizationId,
          entityType: 'CLIENT_PARTNER',
          entityId: created.id,
          action: 'CLIENT_PARTNER_CREATED',
          newDataJson: { clientId: created.clientId, partnerType: created.partnerType, companyName: created.companyName, contactPerson: created.contactPerson, city: created.city, status: created.status },
          metadataJson: { clientId: created.clientId },
        },
      });
    } catch (err) {
      if (err?.name === 'PrismaClientValidationError' || String(err?.message || '').includes('Expected ActivityEntityType')) {
        console.warn('[client-partners] Skipping activity log write because Prisma client enum is not synced yet.');
      } else {
        throw err;
      }
    }
    return created;
  });
}

async function updateClientPartner({ organizationId, partnerId, payload }) {
  const existing = await prisma.clientPartner.findFirst({
    where: { id: partnerId, organizationId },
    select: { id: true, clientId: true, partnerType: true, companyName: true, contactPerson: true, city: true, status: true },
  });

  if (!existing) {
    const err = new Error('Client partner not found.');
    err.code = 'CLIENT_PARTNER_NOT_FOUND';
    throw err;
  }

  const targetClientId = payload.clientId !== undefined ? payload.clientId : existing.clientId;
  if (targetClientId) {
    await ensureClientExists({ organizationId, clientId: targetClientId });
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.clientPartner.update({
      where: { id: partnerId },
      data: {
        ...(payload.clientId !== undefined ? { clientId: payload.clientId } : {}),
        ...(payload.partnerType !== undefined ? { partnerType: payload.partnerType } : {}),
        ...(payload.companyName !== undefined ? { companyName: payload.companyName } : {}),
        ...(payload.contactPerson !== undefined ? { contactPerson: payload.contactPerson || null } : {}),
        ...(payload.phone !== undefined ? { phone: payload.phone || null } : {}),
        ...(payload.email !== undefined ? { email: payload.email || null } : {}),
        ...(payload.address !== undefined ? { address: payload.address || null } : {}),
        ...(payload.country !== undefined ? { country: payload.country || null } : {}),
        ...(payload.city !== undefined ? { city: payload.city || null } : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes || null } : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
      },
      select: partnerSelect,
    });
    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'CLIENT_PARTNER',
        entityId: updated.id,
        action: 'CLIENT_PARTNER_UPDATED',
        oldDataJson: { clientId: existing.clientId, partnerType: existing.partnerType, companyName: existing.companyName, contactPerson: existing.contactPerson, city: existing.city, status: existing.status },
        newDataJson: { clientId: updated.clientId, partnerType: updated.partnerType, companyName: updated.companyName, contactPerson: updated.contactPerson, city: updated.city, status: updated.status },
        metadataJson: { clientId: updated.clientId },
      },
    });
    return updated;
  });
}

module.exports = {
  listClientPartners,
  getClientPartnerById,
  createClientPartner,
  updateClientPartner,
};
