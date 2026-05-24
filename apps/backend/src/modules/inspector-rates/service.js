const { prisma } = require('../../lib/prisma');

async function listInspectorRates({ organizationId, inspectorId }) {
  return prisma.inspectorRate.findMany({
    where: { organizationId, inspectorId },
    orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      inspectorId: true,
      country: true,
      city: true,
      rateType: true,
      currency: true,
      unitRate: true,
      transportAllowance: true,
      mealAllowance: true,
      otRuleText: true,
      effectiveFrom: true,
      effectiveTo: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function ensureInspectorExists({ organizationId, inspectorId }) {
  const inspector = await prisma.inspector.findFirst({
    where: { id: inspectorId, organizationId },
    select: { id: true },
  });

  if (!inspector) {
    const err = new Error('Inspector not found');
    err.code = 'INSPECTOR_NOT_FOUND';
    throw err;
  }
}

function overlap(aStart, aEnd, bStart, bEnd) {
  const aEndValue = aEnd ? new Date(aEnd).getTime() : Number.POSITIVE_INFINITY;
  const bEndValue = bEnd ? new Date(bEnd).getTime() : Number.POSITIVE_INFINITY;
  const aStartValue = new Date(aStart).getTime();
  const bStartValue = new Date(bStart).getTime();
  return aStartValue <= bEndValue && bStartValue <= aEndValue;
}

async function assertNoOverlappingActiveRates({ organizationId, inspectorId, payload, excludeRateId }) {
  if ((payload.status || 'ACTIVE') !== 'ACTIVE') return;

  const existingRates = await prisma.inspectorRate.findMany({
    where: {
      organizationId,
      inspectorId,
      status: 'ACTIVE',
      ...(excludeRateId ? { NOT: { id: excludeRateId } } : {}),
    },
    select: {
      id: true,
      country: true,
      city: true,
      rateType: true,
      effectiveFrom: true,
      effectiveTo: true,
    },
  });

  const sameScope = existingRates.find((rate) => {
    const scopeMatches =
      (rate.country || null) === (payload.country || null) &&
      (rate.city || null) === (payload.city || null) &&
      rate.rateType === payload.rateType;

    if (!scopeMatches) return false;

    return overlap(payload.effectiveFrom, payload.effectiveTo || null, rate.effectiveFrom, rate.effectiveTo || null);
  });

  if (sameScope) {
    const err = new Error('Overlapping active inspector rate');
    err.code = 'INSPECTOR_RATE_OVERLAP';
    throw err;
  }
}

async function createInspectorRate({ organizationId, inspectorId, payload }) {
  await ensureInspectorExists({ organizationId, inspectorId });
  await assertNoOverlappingActiveRates({ organizationId, inspectorId, payload });

  return prisma.inspectorRate.create({
    data: {
      organizationId,
      inspectorId,
      country: payload.country || null,
      city: payload.city || null,
      rateType: payload.rateType,
      currency: payload.currency,
      unitRate: payload.unitRate,
      transportAllowance: payload.transportAllowance ?? null,
      mealAllowance: payload.mealAllowance ?? null,
      otRuleText: payload.otRuleText || null,
      effectiveFrom: payload.effectiveFrom,
      effectiveTo: payload.effectiveTo || null,
      status: payload.status || 'ACTIVE',
    },
    select: {
      id: true,
      inspectorId: true,
      country: true,
      city: true,
      rateType: true,
      currency: true,
      unitRate: true,
      transportAllowance: true,
      mealAllowance: true,
      otRuleText: true,
      effectiveFrom: true,
      effectiveTo: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function updateInspectorRate({ organizationId, inspectorId, rateId, payload }) {
  await ensureInspectorExists({ organizationId, inspectorId });

  const existing = await prisma.inspectorRate.findFirst({
    where: { id: rateId, inspectorId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    const err = new Error('Inspector rate not found');
    err.code = 'INSPECTOR_RATE_NOT_FOUND';
    throw err;
  }

  const current = await prisma.inspectorRate.findUnique({
    where: { id: rateId },
    select: {
      country: true,
      city: true,
      rateType: true,
      currency: true,
      unitRate: true,
      transportAllowance: true,
      mealAllowance: true,
      otRuleText: true,
      effectiveFrom: true,
      effectiveTo: true,
      status: true,
    },
  });

  const nextPayload = {
    country: payload.country !== undefined ? payload.country || null : current.country,
    city: payload.city !== undefined ? payload.city || null : current.city,
    rateType: payload.rateType !== undefined ? payload.rateType : current.rateType,
    currency: payload.currency !== undefined ? payload.currency : current.currency,
    unitRate: payload.unitRate !== undefined ? payload.unitRate : current.unitRate,
    transportAllowance: payload.transportAllowance !== undefined ? payload.transportAllowance ?? null : current.transportAllowance,
    mealAllowance: payload.mealAllowance !== undefined ? payload.mealAllowance ?? null : current.mealAllowance,
    otRuleText: payload.otRuleText !== undefined ? payload.otRuleText || null : current.otRuleText,
    effectiveFrom: payload.effectiveFrom !== undefined ? payload.effectiveFrom : current.effectiveFrom,
    effectiveTo: payload.effectiveTo !== undefined ? payload.effectiveTo || null : current.effectiveTo,
    status: payload.status !== undefined ? payload.status : current.status,
  };

  await assertNoOverlappingActiveRates({ organizationId, inspectorId, payload: nextPayload, excludeRateId: rateId });

  return prisma.inspectorRate.update({
    where: { id: rateId },
    data: {
      ...(payload.country !== undefined ? { country: payload.country || null } : {}),
      ...(payload.city !== undefined ? { city: payload.city || null } : {}),
      ...(payload.rateType !== undefined ? { rateType: payload.rateType } : {}),
      ...(payload.currency !== undefined ? { currency: payload.currency } : {}),
      ...(payload.unitRate !== undefined ? { unitRate: payload.unitRate } : {}),
      ...(payload.transportAllowance !== undefined ? { transportAllowance: payload.transportAllowance ?? null } : {}),
      ...(payload.mealAllowance !== undefined ? { mealAllowance: payload.mealAllowance ?? null } : {}),
      ...(payload.otRuleText !== undefined ? { otRuleText: payload.otRuleText || null } : {}),
      ...(payload.effectiveFrom !== undefined ? { effectiveFrom: payload.effectiveFrom } : {}),
      ...(payload.effectiveTo !== undefined ? { effectiveTo: payload.effectiveTo || null } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
    },
    select: {
      id: true,
      inspectorId: true,
      country: true,
      city: true,
      rateType: true,
      currency: true,
      unitRate: true,
      transportAllowance: true,
      mealAllowance: true,
      otRuleText: true,
      effectiveFrom: true,
      effectiveTo: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

module.exports = { listInspectorRates, createInspectorRate, updateInspectorRate };
