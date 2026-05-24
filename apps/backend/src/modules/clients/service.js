const { prisma } = require('../../lib/prisma');
const { buildOwnershipPools } = require('./ownership-pools');

async function listClients({ organizationId, search, status, page, pageSize, skip, includeOwnershipPools = false }) {
  const where = {
    organizationId,
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { contactName: { contains: search, mode: 'insensitive' } },
            { contactEmail: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [total, items, orgUsers] = await Promise.all([
    prisma.client.count({ where }),
    prisma.client.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
      select: {
        id: true,
        code: true,
        name: true,
        country: true,
        status: true,
        contactName: true,
        contactEmail: true,
        contactPhone: true,
        accountManagerUserId: true,
        accountManagerUser: { select: { id: true, fullName: true, email: true } },
        partners: {
          where: { status: 'ACTIVE' },
          orderBy: [{ companyName: 'asc' }],
          select: {
            id: true,
            partnerType: true,
            companyName: true,
            contactPerson: true,
            email: true,
            phone: true,
            country: true,
            city: true,
            status: true,
          },
        },
        locations: {
          where: { status: 'ACTIVE' },
          orderBy: [{ locationName: 'asc' }],
          select: {
            id: true,
            partnerId: true,
            locationType: true,
            locationName: true,
            personInCharge: true,
            email: true,
            phone: true,
            country: true,
            city: true,
            status: true,
          },
        },
        userAssignments: {
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            role: true,
            isPrimary: true,
            notes: true,
            userId: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        customerFieldDefinitions: {
          where: { isActive: true },
          orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            fieldKey: true,
            label: true,
            dataType: true,
            isRequired: true,
            isActive: true,
            orderIndex: true,
            placeholder: true,
            helpText: true,
            aliasesJson: true,
            optionsJson: true,
            settingsJson: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        createdAt: true,
        updatedAt: true,
      },
    }),
    includeOwnershipPools ? prisma.user.findMany({
      where: { organizationId, status: 'ACTIVE' },
      orderBy: [{ fullName: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, fullName: true, email: true, role: true, title: true, status: true },
    }) : Promise.resolve([]),
  ]);

  return {
    items: (includeOwnershipPools ? items.map((item) => ({ ...item, ownershipPools: buildOwnershipPools({ clientAssignments: item.userAssignments || [], orgUsers }) })) : items).map((item) => ({
      ...item,
      customerFieldDefinitions: Array.isArray(item.customerFieldDefinitions) ? item.customerFieldDefinitions.map(normalizeCustomerFieldDefinition) : [],
    })),
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(Math.ceil(total / pageSize), 1),
    },
  };
}

async function getClientById({ organizationId, clientId }) {
  const client = await prisma.client.findFirst({
    where: { id: clientId, organizationId },
    select: {
      id: true,
      code: true,
      name: true,
      billingName: true,
      billingAddress: true,
      country: true,
      contactName: true,
      contactEmail: true,
      contactPhone: true,
      status: true,
      notes: true,
      customerFieldDefinitions: {
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          fieldKey: true,
          label: true,
          dataType: true,
          isRequired: true,
          isActive: true,
          orderIndex: true,
          placeholder: true,
          helpText: true,
          aliasesJson: true,
          optionsJson: true,
          settingsJson: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      _count: {
        select: {
          bookingJobs: true,
          partners: true,
          locations: true,
        },
      },
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!client) {
    const err = new Error('Client not found');
    err.code = 'CLIENT_NOT_FOUND';
    throw err;
  }

  return client;
}

async function listClientActivity({ organizationId, clientId, limit = 40 }) {
  const bookingIds = (await prisma.bookingJob.findMany({
    where: { organizationId, clientId },
    select: { id: true },
    take: 500,
  })).map((row) => row.id);

  const [partnerLogs, locationLogs, bookingLogs] = await Promise.all([
    prisma.activityLog.findMany({
      where: { organizationId, action: { in: ['CLIENT_PARTNER_CREATED', 'CLIENT_PARTNER_UPDATED'] }, metadataJson: { path: ['clientId'], equals: clientId } },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { id: true, entityType: true, entityId: true, action: true, createdAt: true, metadataJson: true, oldDataJson: true, newDataJson: true },
    }),
    prisma.activityLog.findMany({
      where: { organizationId, action: { in: ['CLIENT_LOCATION_CREATED', 'CLIENT_LOCATION_UPDATED'] }, metadataJson: { path: ['clientId'], equals: clientId } },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { id: true, entityType: true, entityId: true, action: true, createdAt: true, metadataJson: true, oldDataJson: true, newDataJson: true },
    }),
    bookingIds.length ? prisma.activityLog.findMany({
      where: { organizationId, entityType: 'BOOKING_JOB', entityId: { in: bookingIds } },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { id: true, entityType: true, entityId: true, action: true, createdAt: true, metadataJson: true, oldDataJson: true, newDataJson: true },
    }) : [],
  ]);

  const summarizeActivity = (row) => {
    const next = row.newDataJson || {};
    if (row.action === 'CLIENT_PARTNER_CREATED') return `Added partner · ${next.companyName || 'Unnamed partner'}`;
    if (row.action === 'CLIENT_PARTNER_UPDATED') return `Updated partner · ${next.companyName || 'Partner'}`;
    if (row.action === 'CLIENT_LOCATION_CREATED') return `Added location · ${next.locationName || 'Unnamed location'}`;
    if (row.action === 'CLIENT_LOCATION_UPDATED') return `Updated location · ${next.locationName || 'Location'}`;
    if (row.action === 'BOOKING_UPDATED') return `Updated case · ${row.entityId}`;
    return row.action.replace(/_/g, ' ');
  };

  const rows = [...partnerLogs, ...locationLogs, ...bookingLogs]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit)
    .map((row) => ({
      ...row,
      summary: summarizeActivity(row),
    }));

  return rows;
}

async function createClient({ organizationId, payload }) {
  return prisma.client.create({
    data: {
      organizationId,
      code: payload.code || null,
      name: payload.name,
      billingName: payload.billingName || null,
      billingAddress: payload.billingAddress || null,
      country: payload.country || null,
      contactName: payload.contactName || null,
      contactEmail: payload.contactEmail || null,
      contactPhone: payload.contactPhone || null,
      status: payload.status || 'ACTIVE',
      notes: payload.notes || null,
    },
    select: {
      id: true,
      code: true,
      name: true,
      billingName: true,
      billingAddress: true,
      country: true,
      contactName: true,
      contactEmail: true,
      contactPhone: true,
      status: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function updateClient({ organizationId, clientId, payload }) {
  const existing = await prisma.client.findFirst({
    where: { id: clientId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    const err = new Error('Client not found');
    err.code = 'CLIENT_NOT_FOUND';
    throw err;
  }

  return prisma.client.update({
    where: { id: clientId },
    data: {
      ...(payload.code !== undefined ? { code: payload.code || null } : {}),
      ...(payload.name !== undefined ? { name: payload.name } : {}),
      ...(payload.billingName !== undefined ? { billingName: payload.billingName || null } : {}),
      ...(payload.billingAddress !== undefined ? { billingAddress: payload.billingAddress || null } : {}),
      ...(payload.country !== undefined ? { country: payload.country || null } : {}),
      ...(payload.contactName !== undefined ? { contactName: payload.contactName || null } : {}),
      ...(payload.contactEmail !== undefined ? { contactEmail: payload.contactEmail || null } : {}),
      ...(payload.contactPhone !== undefined ? { contactPhone: payload.contactPhone || null } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes || null } : {}),
    },
    select: {
      id: true,
      code: true,
      name: true,
      billingName: true,
      billingAddress: true,
      country: true,
      contactName: true,
      contactEmail: true,
      contactPhone: true,
      status: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function bulkUpdateClients({ organizationId, clientIds = [], payload = {} }) {
  const ids = Array.from(new Set((clientIds || []).filter(Boolean)));
  if (!ids.length) return { count: 0 };
  const data = {
    ...(payload.status !== undefined ? { status: payload.status } : {}),
  };
  const result = await prisma.client.updateMany({
    where: { organizationId, id: { in: ids } },
    data,
  });
  return { count: result.count };
}

function normalizeCustomerFieldDefinition(row) {
  return {
    id: row.id,
    customerId: row.customerId,
    fieldKey: row.fieldKey,
    label: row.label,
    dataType: String(row.dataType || 'TEXT').toUpperCase(),
    isRequired: !!row.isRequired,
    isActive: !!row.isActive,
    orderIndex: Number.isFinite(row.orderIndex) ? row.orderIndex : 0,
    placeholder: row.placeholder || null,
    helpText: row.helpText || null,
    aliasesJson: Array.isArray(row.aliasesJson) ? row.aliasesJson : [],
    optionsJson: row.optionsJson ?? null,
    settingsJson: row.settingsJson ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function listCustomerFieldDefinitions({ organizationId, clientId }) {
  const items = await prisma.customerFieldDefinition.findMany({
    where: { organizationId, customerId: clientId },
    orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
  });
  return items.map(normalizeCustomerFieldDefinition);
}

function parseStringList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item || '').trim()).filter(Boolean);
  if (typeof value === 'string') {
    return value
      .split(/\r?\n|,|;/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeFieldKey(value = '') {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function sanitizeCustomerFieldPayload(payload = {}, { partial = false } = {}) {
  const data = {};
  if (payload.fieldKey !== undefined || !partial) {
    const fieldKey = normalizeFieldKey(payload.fieldKey);
    if (!fieldKey) {
      const err = new Error('Field key is required and must be alphanumeric.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
    data.fieldKey = fieldKey;
  }
  if (payload.label !== undefined || !partial) {
    const label = String(payload.label || '').trim();
    if (!label) {
      const err = new Error('Label is required.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
    data.label = label;
  }
  if (payload.dataType !== undefined || !partial) {
    const dataType = String(payload.dataType || 'TEXT').trim().toUpperCase();
    if (!dataType) {
      const err = new Error('Data type is required.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
    data.dataType = dataType;
  }
  if (payload.isRequired !== undefined) data.isRequired = !!payload.isRequired;
  if (payload.isActive !== undefined) data.isActive = !!payload.isActive;
  if (payload.orderIndex !== undefined) data.orderIndex = Number.isFinite(Number(payload.orderIndex)) ? Number(payload.orderIndex) : 0;
  if (payload.placeholder !== undefined) data.placeholder = payload.placeholder ? String(payload.placeholder).trim() : null;
  if (payload.helpText !== undefined) data.helpText = payload.helpText ? String(payload.helpText).trim() : null;
  if (payload.aliasesJson !== undefined || payload.aliases !== undefined) {
    data.aliasesJson = parseStringList(payload.aliasesJson !== undefined ? payload.aliasesJson : payload.aliases);
  }
  if (payload.optionsJson !== undefined) data.optionsJson = payload.optionsJson ?? null;
  if (payload.settingsJson !== undefined) data.settingsJson = payload.settingsJson ?? null;
  return data;
}

async function createCustomerFieldDefinition({ organizationId, clientId, payload }) {
  const client = await prisma.client.findFirst({ where: { id: clientId, organizationId }, select: { id: true } });
  if (!client) {
    const err = new Error('Client not found');
    err.code = 'CLIENT_NOT_FOUND';
    throw err;
  }
  const data = sanitizeCustomerFieldPayload(payload, { partial: false });
  const created = await prisma.customerFieldDefinition.create({
    data: {
      organizationId,
      customerId: clientId,
      ...data,
    },
  });
  return normalizeCustomerFieldDefinition(created);
}

async function updateCustomerFieldDefinition({ organizationId, clientId, fieldId, payload }) {
  const existing = await prisma.customerFieldDefinition.findFirst({
    where: { id: fieldId, organizationId, customerId: clientId },
  });
  if (!existing) {
    const err = new Error('Customer field definition not found');
    err.code = 'CUSTOMER_FIELD_DEFINITION_NOT_FOUND';
    throw err;
  }
  const data = sanitizeCustomerFieldPayload(payload, { partial: true });
  const updated = await prisma.customerFieldDefinition.update({
    where: { id: fieldId },
    data,
  });
  return normalizeCustomerFieldDefinition(updated);
}

module.exports = { listClients, getClientById, listClientActivity, createClient, updateClient, bulkUpdateClients, listCustomerFieldDefinitions, createCustomerFieldDefinition, updateCustomerFieldDefinition, buildOwnershipPools };
