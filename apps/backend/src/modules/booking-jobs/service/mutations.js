const { prisma } = require('../lib');

function normalizeDateTimeInput(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T00:00:00.000Z`);
  return value;
}

async function ensureClientExists(tx, { organizationId, clientId }) {
  const client = await tx.client.findFirst({
    where: { id: clientId, organizationId },
    select: { id: true },
  });

  if (!client) {
    const err = new Error('Client not found.');
    err.code = 'CLIENT_NOT_FOUND';
    throw err;
  }

  return client;
}

async function loadPartner(tx, { organizationId, partnerId }) {
  if (!partnerId) return null;

  const partner = await tx.clientPartner.findFirst({
    where: { id: partnerId, organizationId },
    select: { id: true, clientId: true, companyName: true },
  });

  if (!partner) {
    const err = new Error('Client partner not found.');
    err.code = 'CLIENT_PARTNER_NOT_FOUND';
    throw err;
  }

  return partner;
}

async function loadLocation(tx, { organizationId, locationId }) {
  if (!locationId) return null;

  const location = await tx.clientLocation.findFirst({
    where: { id: locationId, organizationId },
    select: { id: true, clientId: true, partnerId: true, locationName: true },
  });

  if (!location) {
    const err = new Error('Client location not found.');
    err.code = 'CLIENT_LOCATION_NOT_FOUND';
    throw err;
  }

  return location;
}

async function validateBookingPartnerLocation(tx, { organizationId, clientId, partnerId, locationId }) {
  await ensureClientExists(tx, { organizationId, clientId });

  const partner = await loadPartner(tx, { organizationId, partnerId });
  const location = await loadLocation(tx, { organizationId, locationId });

  if (partner && partner.clientId !== clientId) {
    const err = new Error('partnerId must belong to the same client as the booking.');
    err.code = 'BOOKING_PARTNER_CLIENT_MISMATCH';
    throw err;
  }

  if (location && location.clientId !== clientId) {
    const err = new Error('locationId must belong to the same client as the booking.');
    err.code = 'BOOKING_LOCATION_CLIENT_MISMATCH';
    throw err;
  }

  if (partner && location && location.partnerId && location.partnerId !== partner.id) {
    const err = new Error('locationId must belong to the selected partner when location already has a linked partner.');
    err.code = 'BOOKING_PARTNER_LOCATION_MISMATCH';
    throw err;
  }

  return { partner, location };
}

function buildBookingSelect() {
  return {
    id: true,
    clientId: true,
    partnerId: true,
    locationId: true,
    bookingNumber: true,
    referenceNo: true,
    sourceReference: true,
    country: true,
    city: true,
    supplierName: true,
    sourceChannel: true,
    externalRequestRef: true,
    coordinatorUserId: true,
    raPtOwnerUserId: true,
    currentOwnerUserId: true,
    leadInspectorId: true,
    chatApp: true,
    chatGroupRef: true,
    nextAction: true,
    lastCheckInAt: true,
    inspectionDateLast: true,
    totalItems: true,
    totalContainers: true,
    bookingStatus: true,
    matchingStatus: true,
    assignmentStatus: true,
    approvalStatus: true,
    costStatus: true,
    riskLevel: true,
    remarks: true,
    createdAt: true,
    updatedAt: true,
  };
}

async function createBookingJob({ organizationId, payload }) {
  return prisma.$transaction(async (tx) => {
    const { partner } = await validateBookingPartnerLocation(tx, {
      organizationId,
      clientId: payload.clientId,
      partnerId: payload.partnerId || null,
      locationId: payload.locationId || null,
    });

    const year = new Date().getUTCFullYear();
    const latestBooking = await tx.bookingJob.findFirst({
      where: { organizationId, bookingNumber: { startsWith: `VN-${year}-` } },
      orderBy: { createdAt: 'desc' },
      select: { bookingNumber: true },
    });
    const latestSeq = latestBooking?.bookingNumber ? Number(String(latestBooking.bookingNumber).split('-').pop()) || 0 : 0;
    const generatedBookingNumber = payload.bookingNumber || `VN-${year}-${String(latestSeq + 1).padStart(3, '0')}`;

    return tx.bookingJob.create({
      data: {
        organizationId,
        clientId: payload.clientId,
        partnerId: payload.partnerId || null,
        locationId: payload.locationId || null,
        coordinatorUserId: payload.coordinatorUserId || null,
        raPtOwnerUserId: payload.raPtOwnerUserId || null,
        currentOwnerUserId: payload.currentOwnerUserId || null,
        referenceNo: payload.referenceNo || null,
        bookingNumber: generatedBookingNumber,
        leadInspectorId: payload.leadInspectorId || null,
        sourceReference: payload.sourceReference || null,
        supplierName: payload.supplierName !== undefined ? (payload.supplierName || null) : (partner?.companyName || null),
        poNumber: payload.poNumber || null,
        shipmentType: payload.shipmentType || null,
        findingStatus: payload.findingStatus || null,
        poStatus: payload.poStatus || null,
        containerStatus: payload.containerStatus || null,
        bookingDate: normalizeDateTimeInput(payload.bookingDate),
        cargoReadyDate: normalizeDateTimeInput(payload.cargoReadyDate),
        country: payload.country || null,
        city: payload.city || null,
        containerLoadingDate: normalizeDateTimeInput(payload.containerLoadingDate),
        etdAt: normalizeDateTimeInput(payload.etdAt),
        inspectionDateLast: normalizeDateTimeInput(payload.inspectionDateLast),
        canInspectWithoutLots: Boolean(payload.canInspectWithoutLots),
        requestCertificates: Boolean(payload.requestCertificates),
        certificateRequested: Boolean(payload.certificateRequested),
        certificateReceived: Boolean(payload.certificateReceived),
        certificateVerified: Boolean(payload.certificateVerified),
        documentCategory: payload.documentCategory || null,
        lotsText: payload.lotsText || null,
        documentsText: payload.documentsText || null,
        tlcText: payload.tlcText || null,
        pspiText: payload.pspiText || null,
        formattedDataText: payload.formattedDataText || null,
        totalItems: payload.totalItems ?? null,
        totalContainers: payload.totalContainers ?? null,
        bookingStatus: payload.bookingStatus || 'NEW',
        matchingStatus: payload.matchingStatus || 'NOT_CHECKED',
        assignmentStatus: payload.assignmentStatus || 'NOT_ASSIGNED',
        approvalStatus: payload.approvalStatus || 'NOT_SUBMITTED',
        costStatus: payload.costStatus || 'NOT_STARTED',
        riskLevel: payload.riskLevel || 'LOW',
        remarks: payload.remarks || null,
      },
      select: buildBookingSelect(),
    });
  });
}

async function updateBookingJob({ organizationId, bookingJobId, payload, actorUserId }) {
  const existing = await prisma.bookingJob.findFirst({
    where: { id: bookingJobId, organizationId },
    select: buildBookingSelect(),
  });
  if (!existing) {
    const err = new Error('Booking job not found');
    err.code = 'BOOKING_JOB_NOT_FOUND';
    throw err;
  }

  return prisma.$transaction(async (tx) => {
    const targetClientId = payload.clientId !== undefined ? payload.clientId : existing.clientId;
    const targetPartnerId = payload.partnerId !== undefined ? (payload.partnerId || null) : existing.partnerId;
    const targetLocationId = payload.locationId !== undefined ? (payload.locationId || null) : existing.locationId;
    const { partner } = await validateBookingPartnerLocation(tx, {
      organizationId,
      clientId: targetClientId,
      partnerId: targetPartnerId,
      locationId: targetLocationId,
    });

    const updated = await tx.bookingJob.update({
      where: { id: bookingJobId },
      data: {
        ...(payload.clientId !== undefined ? { clientId: payload.clientId } : {}),
        ...(payload.partnerId !== undefined ? { partnerId: payload.partnerId || null } : {}),
        ...(payload.locationId !== undefined ? { locationId: payload.locationId || null } : {}),
        ...(payload.coordinatorUserId !== undefined ? { coordinatorUserId: payload.coordinatorUserId || null } : {}),
        ...(payload.referenceNo !== undefined ? { referenceNo: payload.referenceNo || null } : {}),
        ...(payload.bookingNumber !== undefined ? { bookingNumber: payload.bookingNumber } : {}),
        ...(payload.sourceReference !== undefined ? { sourceReference: payload.sourceReference || null } : {}),
        ...(payload.poNumber !== undefined ? { poNumber: payload.poNumber || null } : {}),
        ...(payload.shipmentType !== undefined ? { shipmentType: payload.shipmentType || null } : {}),
        ...(payload.findingStatus !== undefined ? { findingStatus: payload.findingStatus || null } : {}),
        ...(payload.poStatus !== undefined ? { poStatus: payload.poStatus || null } : {}),
        ...(payload.containerStatus !== undefined ? { containerStatus: payload.containerStatus || null } : {}),
        ...(payload.bookingDate !== undefined ? { bookingDate: normalizeDateTimeInput(payload.bookingDate) } : {}),
        ...(payload.cargoReadyDate !== undefined ? { cargoReadyDate: normalizeDateTimeInput(payload.cargoReadyDate) } : {}),
        ...(payload.country !== undefined ? { country: payload.country || null } : {}),
        ...(payload.city !== undefined ? { city: payload.city || null } : {}),
        ...(payload.containerLoadingDate !== undefined ? { containerLoadingDate: normalizeDateTimeInput(payload.containerLoadingDate) } : {}),
        ...(payload.etdAt !== undefined ? { etdAt: normalizeDateTimeInput(payload.etdAt) } : {}),
        ...(payload.supplierName !== undefined
          ? { supplierName: payload.supplierName || null }
          : payload.partnerId !== undefined
            ? { supplierName: partner?.companyName || null }
            : {}),
        ...(payload.sourceChannel !== undefined ? { sourceChannel: payload.sourceChannel || null } : {}),
        ...(payload.externalRequestRef !== undefined ? { externalRequestRef: payload.externalRequestRef || null } : {}),
        ...(payload.leadInspectorId !== undefined ? { leadInspectorId: payload.leadInspectorId || null } : {}),
        ...(payload.raPtOwnerUserId !== undefined ? { raPtOwnerUserId: payload.raPtOwnerUserId || null } : {}),
        ...(payload.currentOwnerUserId !== undefined ? { currentOwnerUserId: payload.currentOwnerUserId || null } : {}),
        ...(payload.chatApp !== undefined ? { chatApp: payload.chatApp || null } : {}),
        ...(payload.chatGroupRef !== undefined ? { chatGroupRef: payload.chatGroupRef || null } : {}),
        ...(payload.nextAction !== undefined ? { nextAction: payload.nextAction || null } : {}),
        ...(payload.lastCheckInAt !== undefined ? { lastCheckInAt: payload.lastCheckInAt || null } : {}),
        ...(payload.inspectionDateLast !== undefined ? { inspectionDateLast: normalizeDateTimeInput(payload.inspectionDateLast) } : {}),
        ...(payload.canInspectWithoutLots !== undefined ? { canInspectWithoutLots: Boolean(payload.canInspectWithoutLots) } : {}),
        ...(payload.requestCertificates !== undefined ? { requestCertificates: Boolean(payload.requestCertificates) } : {}),
        ...(payload.certificateRequested !== undefined ? { certificateRequested: Boolean(payload.certificateRequested) } : {}),
        ...(payload.certificateReceived !== undefined ? { certificateReceived: Boolean(payload.certificateReceived) } : {}),
        ...(payload.certificateVerified !== undefined ? { certificateVerified: Boolean(payload.certificateVerified) } : {}),
        ...(payload.documentCategory !== undefined ? { documentCategory: payload.documentCategory || null } : {}),
        ...(payload.lotsText !== undefined ? { lotsText: payload.lotsText || null } : {}),
        ...(payload.documentsText !== undefined ? { documentsText: payload.documentsText || null } : {}),
        ...(payload.tlcText !== undefined ? { tlcText: payload.tlcText || null } : {}),
        ...(payload.pspiText !== undefined ? { pspiText: payload.pspiText || null } : {}),
        ...(payload.formattedDataText !== undefined ? { formattedDataText: payload.formattedDataText || null } : {}),
        ...(payload.totalItems !== undefined ? { totalItems: payload.totalItems ?? null } : {}),
        ...(payload.totalContainers !== undefined ? { totalContainers: payload.totalContainers ?? null } : {}),
        ...(payload.invoiceNumber !== undefined ? { invoiceNumber: payload.invoiceNumber || null } : {}),
        ...(payload.sealNumber !== undefined ? { sealNumber: payload.sealNumber || null } : {}),
        ...(payload.otDuration !== undefined ? { otDuration: payload.otDuration || null } : {}),
        ...(payload.reportCaptured !== undefined ? { reportCaptured: Boolean(payload.reportCaptured) } : {}),
        ...(payload.remarks !== undefined ? { remarks: payload.remarks || null } : {}),
      },
      select: buildBookingSelect(),
    });

    await tx.activityLog.create({
      data: {
        organizationId,
        entityType: 'BOOKING_JOB',
        entityId: existing.id,
        action: 'BOOKING_UPDATED',
        actorUserId: actorUserId || null,
        oldDataJson: {
          clientId: existing.clientId,
          partnerId: existing.partnerId,
          locationId: existing.locationId,
          coordinatorUserId: existing.coordinatorUserId,
          referenceNo: existing.referenceNo,
          bookingNumber: existing.bookingNumber,
          sourceReference: existing.sourceReference,
          poNumber: existing.poNumber,
          shipmentType: existing.shipmentType,
          findingStatus: existing.findingStatus,
          poStatus: existing.poStatus,
          containerStatus: existing.containerStatus,
          bookingDate: existing.bookingDate,
          cargoReadyDate: existing.cargoReadyDate,
          country: existing.country,
          city: existing.city,
          containerLoadingDate: existing.containerLoadingDate,
          etdAt: existing.etdAt,
          supplierName: existing.supplierName,
          sourceChannel: existing.sourceChannel,
          externalRequestRef: existing.externalRequestRef,
          leadInspectorId: existing.leadInspectorId,
          raPtOwnerUserId: existing.raPtOwnerUserId,
          currentOwnerUserId: existing.currentOwnerUserId,
          chatApp: existing.chatApp,
          chatGroupRef: existing.chatGroupRef,
          nextAction: existing.nextAction,
          lastCheckInAt: existing.lastCheckInAt,
          inspectionDateLast: existing.inspectionDateLast,
          totalItems: existing.totalItems,
          totalContainers: existing.totalContainers,
          remarks: existing.remarks,
        },
        newDataJson: {
          clientId: payload.clientId !== undefined ? payload.clientId : existing.clientId,
          partnerId: payload.partnerId !== undefined ? (payload.partnerId || null) : existing.partnerId,
          locationId: payload.locationId !== undefined ? (payload.locationId || null) : existing.locationId,
          coordinatorUserId: payload.coordinatorUserId !== undefined ? (payload.coordinatorUserId || null) : existing.coordinatorUserId,
          referenceNo: payload.referenceNo !== undefined ? (payload.referenceNo || null) : existing.referenceNo,
          bookingNumber: payload.bookingNumber !== undefined ? payload.bookingNumber : existing.bookingNumber,
          sourceReference: payload.sourceReference !== undefined ? (payload.sourceReference || null) : existing.sourceReference,
          poNumber: payload.poNumber !== undefined ? (payload.poNumber || null) : existing.poNumber,
          shipmentType: payload.shipmentType !== undefined ? (payload.shipmentType || null) : existing.shipmentType,
          findingStatus: payload.findingStatus !== undefined ? (payload.findingStatus || null) : existing.findingStatus,
          poStatus: payload.poStatus !== undefined ? (payload.poStatus || null) : existing.poStatus,
          containerStatus: payload.containerStatus !== undefined ? (payload.containerStatus || null) : existing.containerStatus,
          bookingDate: payload.bookingDate !== undefined ? normalizeDateTimeInput(payload.bookingDate) : existing.bookingDate,
          cargoReadyDate: payload.cargoReadyDate !== undefined ? normalizeDateTimeInput(payload.cargoReadyDate) : existing.cargoReadyDate,
          country: payload.country !== undefined ? (payload.country || null) : existing.country,
          city: payload.city !== undefined ? (payload.city || null) : existing.city,
          containerLoadingDate: payload.containerLoadingDate !== undefined ? normalizeDateTimeInput(payload.containerLoadingDate) : existing.containerLoadingDate,
          etdAt: payload.etdAt !== undefined ? normalizeDateTimeInput(payload.etdAt) : existing.etdAt,
          supplierName: payload.supplierName !== undefined ? (payload.supplierName || null) : (payload.partnerId !== undefined ? (partner?.companyName || null) : existing.supplierName),
          sourceChannel: payload.sourceChannel !== undefined ? (payload.sourceChannel || null) : existing.sourceChannel,
          externalRequestRef: payload.externalRequestRef !== undefined ? (payload.externalRequestRef || null) : existing.externalRequestRef,
          leadInspectorId: payload.leadInspectorId !== undefined ? (payload.leadInspectorId || null) : existing.leadInspectorId,
          raPtOwnerUserId: payload.raPtOwnerUserId !== undefined ? (payload.raPtOwnerUserId || null) : existing.raPtOwnerUserId,
          currentOwnerUserId: payload.currentOwnerUserId !== undefined ? (payload.currentOwnerUserId || null) : existing.currentOwnerUserId,
          chatApp: payload.chatApp !== undefined ? (payload.chatApp || null) : existing.chatApp,
          chatGroupRef: payload.chatGroupRef !== undefined ? (payload.chatGroupRef || null) : existing.chatGroupRef,
          nextAction: payload.nextAction !== undefined ? (payload.nextAction || null) : existing.nextAction,
          lastCheckInAt: payload.lastCheckInAt !== undefined ? (payload.lastCheckInAt || null) : existing.lastCheckInAt,
          inspectionDateLast: payload.inspectionDateLast !== undefined ? (payload.inspectionDateLast || null) : existing.inspectionDateLast,
          totalItems: payload.totalItems !== undefined ? (payload.totalItems ?? null) : existing.totalItems,
          totalContainers: payload.totalContainers !== undefined ? (payload.totalContainers ?? null) : existing.totalContainers,
          remarks: payload.remarks !== undefined ? (payload.remarks || null) : existing.remarks,
        },
        metadataJson: { actorUserId: actorUserId || null, updatedFields: Object.keys(payload || {}) },
      },
    });

    return updated;
  });
}

module.exports = { createBookingJob, updateBookingJob };
