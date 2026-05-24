const { prisma } = require('../../lib/prisma');

async function listInspectors({ organizationId, search, country, city, type, status, availabilityStatus, page, pageSize, skip }) {
  const where = {
    organizationId,
    ...(country ? { country } : {}),
    ...(city ? { city } : {}),
    ...(type ? { inspectorType: type } : {}),
    ...(status ? { status } : {}),
    ...(availabilityStatus ? { availabilityStatus } : {}),
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [total, items] = await Promise.all([
    prisma.inspector.count({ where }),
    prisma.inspector.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
      select: {
        id: true,
        code: true,
        fullName: true,
        inspectorType: true,
        country: true,
        city: true,
        email: true,
        phone: true,
        paymentMethodDefault: true,
        currencyDefault: true,
        status: true,
        availabilityStatus: true,
        createdAt: true,
        updatedAt: true,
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

async function getInspectorById({ organizationId, inspectorId }) {
  const item = await prisma.inspector.findFirst({
    where: { id: inspectorId, organizationId },
    select: {
      id: true,
      code: true,
      fullName: true,
      inspectorType: true,
      country: true,
      city: true,
      email: true,
      phone: true,
      address: true,
      idNumber: true,
      paypalEmail: true,
      bankAccountName: true,
      bankAccountNumber: true,
      bankName: true,
      paymentMethodDefault: true,
      currencyDefault: true,
      status: true,
      availabilityStatus: true,
      strengthsText: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { leadBookings: true } },
    },
  });
  if (!item) {
    const err = new Error('Inspector not found');
    err.code = 'INSPECTOR_NOT_FOUND';
    throw err;
  }
  return item;
}

async function createInspector({ organizationId, payload }) {
  return prisma.inspector.create({
    data: {
      organizationId,
      code: payload.code || null,
      fullName: payload.fullName,
      inspectorType: payload.inspectorType,
      country: payload.country || null,
      city: payload.city || null,
      email: payload.email || null,
      phone: payload.phone || null,
      address: payload.address || null,
      idNumber: payload.idNumber || null,
      paypalEmail: payload.paypalEmail || null,
      bankAccountName: payload.bankAccountName || null,
      bankAccountNumber: payload.bankAccountNumber || null,
      bankName: payload.bankName || null,
      paymentMethodDefault: payload.paymentMethodDefault || null,
      currencyDefault: payload.currencyDefault || null,
      status: payload.status || 'ACTIVE',
      availabilityStatus: payload.availabilityStatus || null,
      strengthsText: payload.strengthsText || null,
      notes: payload.notes || null,
    },
    select: {
      id: true,
      code: true,
      fullName: true,
      inspectorType: true,
      country: true,
      city: true,
      email: true,
      phone: true,
      address: true,
      idNumber: true,
      paypalEmail: true,
      bankAccountName: true,
      bankAccountNumber: true,
      bankName: true,
      paymentMethodDefault: true,
      currencyDefault: true,
      status: true,
      availabilityStatus: true,
      strengthsText: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function updateInspector({ organizationId, inspectorId, payload }) {
  const existing = await prisma.inspector.findFirst({
    where: { id: inspectorId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    const err = new Error('Inspector not found');
    err.code = 'INSPECTOR_NOT_FOUND';
    throw err;
  }

  return prisma.inspector.update({
    where: { id: inspectorId },
    data: {
      ...(payload.code !== undefined ? { code: payload.code || null } : {}),
      ...(payload.fullName !== undefined ? { fullName: payload.fullName } : {}),
      ...(payload.inspectorType !== undefined ? { inspectorType: payload.inspectorType } : {}),
      ...(payload.country !== undefined ? { country: payload.country || null } : {}),
      ...(payload.city !== undefined ? { city: payload.city || null } : {}),
      ...(payload.email !== undefined ? { email: payload.email || null } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone || null } : {}),
      ...(payload.address !== undefined ? { address: payload.address || null } : {}),
      ...(payload.idNumber !== undefined ? { idNumber: payload.idNumber || null } : {}),
      ...(payload.paypalEmail !== undefined ? { paypalEmail: payload.paypalEmail || null } : {}),
      ...(payload.bankAccountName !== undefined ? { bankAccountName: payload.bankAccountName || null } : {}),
      ...(payload.bankAccountNumber !== undefined ? { bankAccountNumber: payload.bankAccountNumber || null } : {}),
      ...(payload.bankName !== undefined ? { bankName: payload.bankName || null } : {}),
      ...(payload.paymentMethodDefault !== undefined ? { paymentMethodDefault: payload.paymentMethodDefault || null } : {}),
      ...(payload.currencyDefault !== undefined ? { currencyDefault: payload.currencyDefault || null } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.availabilityStatus !== undefined ? { availabilityStatus: payload.availabilityStatus || null } : {}),
      ...(payload.strengthsText !== undefined ? { strengthsText: payload.strengthsText || null } : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes || null } : {}),
    },
    select: {
      id: true,
      code: true,
      fullName: true,
      inspectorType: true,
      country: true,
      city: true,
      email: true,
      phone: true,
      address: true,
      idNumber: true,
      paypalEmail: true,
      bankAccountName: true,
      bankAccountNumber: true,
      bankName: true,
      paymentMethodDefault: true,
      currencyDefault: true,
      status: true,
      availabilityStatus: true,
      strengthsText: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function bulkUpdateInspectors({ organizationId, inspectorIds = [], payload = {} }) {
  const ids = Array.from(new Set((inspectorIds || []).filter(Boolean)));
  if (!ids.length) return { count: 0 };
  const data = {
    ...(payload.status !== undefined ? { status: payload.status } : {}),
    ...(payload.availabilityStatus !== undefined ? { availabilityStatus: payload.availabilityStatus } : {}),
  };
  const result = await prisma.inspector.updateMany({
    where: { organizationId, id: { in: ids } },
    data,
  });
  return { count: result.count };
}

module.exports = { listInspectors, getInspectorById, createInspector, updateInspector, bulkUpdateInspectors };
