const { prisma } = require('../../lib/prisma');

function buildLocationWhere({ organizationId, clientId, partnerId, locationType, status, search }) {
  return {
    organizationId,
    ...(clientId ? { clientId } : {}),
    ...(partnerId ? { partnerId } : {}),
    ...(locationType ? { locationType } : {}),
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { locationName: { contains: search, mode: 'insensitive' } },
            { personInCharge: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
            { address: { contains: search, mode: 'insensitive' } },
            { city: { contains: search, mode: 'insensitive' } },
            { country: { contains: search, mode: 'insensitive' } },
            { partner: { companyName: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
}

const locationSelect = {
  id: true,
  clientId: true,
  partnerId: true,
  locationType: true,
  locationName: true,
  personInCharge: true,
  phone: true,
  email: true,
  address: true,
  country: true,
  city: true,
  notes: true,
  status: true,
  client: { select: { id: true, name: true, code: true } },
  partner: { select: { id: true, companyName: true, partnerType: true, contactPerson: true, email: true, phone: true, status: true } },
  _count: { select: { bookingJobs: true } },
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

async function ensurePartnerMatchesClient({ organizationId, clientId, partnerId }) {
  if (!partnerId) return null;

  const partner = await prisma.clientPartner.findFirst({
    where: { id: partnerId, organizationId },
    select: { id: true, clientId: true },
  });

  if (!partner) {
    const err = new Error('Client partner not found.');
    err.code = 'CLIENT_PARTNER_NOT_FOUND';
    throw err;
  }

  if (partner.clientId !== clientId) {
    const err = new Error('partnerId must belong to the same client.');
    err.code = 'CLIENT_LOCATION_PARTNER_CLIENT_MISMATCH';
    throw err;
  }

  return partner;
}

async function listClientLocations({ organizationId, clientId, partnerId, locationType, status, search, page, pageSize, skip }) {
  const where = buildLocationWhere({ organizationId, clientId, partnerId, locationType, status, search });

  const [total, items] = await Promise.all([
    prisma.clientLocation.count({ where }),
    prisma.clientLocation.findMany({
      where,
      orderBy: [{ status: 'asc' }, { locationName: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: pageSize,
      select: locationSelect,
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

async function getClientLocationById({ organizationId, locationId }) {
  const location = await prisma.clientLocation.findFirst({
    where: { id: locationId, organizationId },
    select: locationSelect,
  });

  if (!location) {
    const err = new Error('Client location not found.');
    err.code = 'CLIENT_LOCATION_NOT_FOUND';
    throw err;
  }

  return location;
}

async function createClientLocation({ organizationId, payload }) {
  await ensureClientExists({ organizationId, clientId: payload.clientId });
  await ensurePartnerMatchesClient({ organizationId, clientId: payload.clientId, partnerId: payload.partnerId || null });

  return prisma.$transaction(async (tx) => {
    const created = await tx.clientLocation.create({
      data: {
        organizationId,
        clientId: payload.clientId,
        partnerId: payload.partnerId || null,
        locationType: payload.locationType,
        locationName: payload.locationName,
        personInCharge: payload.personInCharge || null,
        phone: payload.phone || null,
        email: payload.email || null,
        address: payload.address || null,
        country: payload.country || null,
        city: payload.city || null,
        notes: payload.notes || null,
        status: payload.status || 'ACTIVE',
      },
      select: locationSelect,
    });
    try {
      await tx.activityLog.create({
        data: {
          organizationId,
          entityType: 'CLIENT_LOCATION',
          entityId: created.id,
          action: 'CLIENT_LOCATION_CREATED',
          newDataJson: { clientId: created.clientId, partnerId: created.partnerId, locationType: created.locationType, locationName: created.locationName, personInCharge: created.personInCharge, city: created.city, status: created.status },
          metadataJson: { clientId: created.clientId },
        },
      });
    } catch (err) {
      if (err?.name === 'PrismaClientValidationError' || String(err?.message || '').includes('Expected ActivityEntityType')) {
        console.warn('[client-locations] Skipping activity log write because Prisma client enum is not synced yet.');
      } else {
        throw err;
      }
    }
    return created;
  });
}

async function updateClientLocation({ organizationId, locationId, payload }) {
  const existing = await prisma.clientLocation.findFirst({
    where: { id: locationId, organizationId },
    select: { id: true, clientId: true, partnerId: true, locationType: true, locationName: true, personInCharge: true, city: true, status: true },
  });

  if (!existing) {
    const err = new Error('Client location not found.');
    err.code = 'CLIENT_LOCATION_NOT_FOUND';
    throw err;
  }

  const targetClientId = payload.clientId !== undefined ? payload.clientId : existing.clientId;
  const targetPartnerId = payload.partnerId !== undefined ? (payload.partnerId || null) : existing.partnerId;

  await ensureClientExists({ organizationId, clientId: targetClientId });
  await ensurePartnerMatchesClient({ organizationId, clientId: targetClientId, partnerId: targetPartnerId });

  return prisma.$transaction(async (tx) => {
    const updated = await tx.clientLocation.update({
      where: { id: locationId },
      data: {
        ...(payload.clientId !== undefined ? { clientId: payload.clientId } : {}),
        ...(payload.partnerId !== undefined ? { partnerId: payload.partnerId || null } : {}),
        ...(payload.locationType !== undefined ? { locationType: payload.locationType } : {}),
        ...(payload.locationName !== undefined ? { locationName: payload.locationName } : {}),
        ...(payload.personInCharge !== undefined ? { personInCharge: payload.personInCharge || null } : {}),
        ...(payload.phone !== undefined ? { phone: payload.phone || null } : {}),
        ...(payload.email !== undefined ? { email: payload.email || null } : {}),
        ...(payload.address !== undefined ? { address: payload.address || null } : {}),
        ...(payload.country !== undefined ? { country: payload.country || null } : {}),
        ...(payload.city !== undefined ? { city: payload.city || null } : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes || null } : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
      },
      select: locationSelect,
    });
    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'CLIENT_LOCATION',
        entityId: updated.id,
        action: 'CLIENT_LOCATION_UPDATED',
        oldDataJson: { clientId: existing.clientId, partnerId: existing.partnerId, locationType: existing.locationType, locationName: existing.locationName, personInCharge: existing.personInCharge, city: existing.city, status: existing.status },
        newDataJson: { clientId: updated.clientId, partnerId: updated.partnerId, locationType: updated.locationType, locationName: updated.locationName, personInCharge: updated.personInCharge, city: updated.city, status: updated.status },
        metadataJson: { clientId: updated.clientId },
      },
    });
    return updated;
  });
}

module.exports = {
  listClientLocations,
  getClientLocationById,
  createClientLocation,
  updateClientLocation,
};
