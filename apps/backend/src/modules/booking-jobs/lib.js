const { prisma } = require('../../lib/prisma');
const { BOOKING_ACTION_METADATA } = require('../../contracts/actions');
const { listBoardRecordCustomValuesByBookingIds } = require('../board-columns/value-service');

function bookingTransitionError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function bookingJobDetailSelect() {
  return {
    id: true,
    bookingNumber: true,
    poNumber: true,
    referenceNo: true,
    findingStatus: true,
    poStatus: true,
    containerStatus: true,
    sourceReference: true,
    sourceChannel: true,
    externalRequestRef: true,
    shipmentType: true,
    bookingDate: true,
    cargoReadyDate: true,
    country: true,
    city: true,
    containerLoadingDate: true,
    etdAt: true,
    inspectionDateLast: true,
    canInspectWithoutLots: true,
    requestCertificates: true,
    certificateRequested: true,
    certificateReceived: true,
    certificateVerified: true,
    documentCategory: true,
    lotsText: true,
    documentsText: true,
    tlcText: true,
    pspiText: true,
    formattedDataText: true,
    totalItems: true,
    totalContainers: true,
    bookingStatus: true,
    caseStage: true,
    caseSubstatus: true,
    matchingStatus: true,
    assignmentStatus: true,
    approvalStatus: true,
    costStatus: true,
    riskLevel: true,
    supplierName: true,
    partnerId: true,
    locationId: true,
    chatApp: true,
    chatGroupRef: true,
    evidenceStatus: true,
    cloudUploadStatus: true,
    verifycargoStatus: true,
    finalizationStatus: true,
    nextAction: true,
    lastCheckInAt: true,
    isBlocked: true,
    blockedReason: true,
    doneAt: true,
    totalCostUsd: true,
    totalCostRmb: true,
    totalCostClaimUsd: true,
    invoiceNumber: true,
    sealNumber: true,
    otDuration: true,
    reportCaptured: true,
    remarks: true,
    client: { select: { id: true, name: true, code: true, country: true } },
    partner: { select: { id: true, partnerType: true, companyName: true, contactPerson: true, phone: true, email: true, city: true, country: true, status: true } },
    location: { select: { id: true, partnerId: true, locationType: true, locationName: true, personInCharge: true, phone: true, email: true, city: true, country: true, status: true } },
    coordinator: { select: { id: true, fullName: true, email: true } },
    leadInspector: { select: { id: true, fullName: true, country: true, city: true } },
    raPtOwner: { select: { id: true, fullName: true, email: true } },
    currentOwner: { select: { id: true, fullName: true, email: true } },
    createdFromImportBatch: { select: { id: true, sourceType: true, fileName: true, importStatus: true } },
    costSummary: { select: { bookingJobId: true, baseCostUsd: true, feeCostUsd: true, transportCostUsd: true, otherCostUsd: true, otCostUsd: true, totalCostUsd: true, totalCostRmb: true, totalClaimUsd: true, updatedAt: true } },
    containers: { orderBy: { createdAt: 'asc' }, select: { id: true, containerNumber: true, itemsCount: true, inspectionDate: true, country: true, city: true, containerStatus: true, source1Status: true, source2MatchStatus: true, remarks: true } },
    sourceLinks: { orderBy: { createdAt: 'asc' }, select: { id: true, sourceType: true, sourceRecordKey: true, importBatchId: true, linkedAt: true } },
    documents: { orderBy: { createdAt: 'asc' }, select: { id: true, category: true, label: true, status: true, notes: true, fileUrl: true, isCertificate: true, createdAt: true, updatedAt: true } },
    reportAssets: { orderBy: { createdAt: 'asc' }, select: { id: true, label: true, fileUrl: true, notes: true, lotRef: true, containerRef: true, createdAt: true, updatedAt: true } },
    matches: { orderBy: { createdAt: 'desc' }, select: { id: true, matchType: true, sourceA: true, sourceB: true, matchStatus: true, mismatchReason: true, reviewedAt: true, reviewedByUser: { select: { id: true, fullName: true } }, container: { select: { id: true, containerNumber: true } } } },
    _count: { select: { containers: true, matches: true, assignments: true, paymentRequests: true, alerts: true } },
    createdAt: true,
    updatedAt: true,
  };
}

const BOOKING_ACTION_RULES = {
  'mark-ready-for-assignment': {
    from: ['NEW', 'IMPORTED', 'MATCHING_PENDING'],
    successStatus: 200,
    resolveNextStatus: () => 'READY_FOR_ASSIGNMENT',
    validate(current) {
      if (!['MATCHED', 'PARTIAL_MATCH'].includes(current.matchingStatus)) throw bookingTransitionError('BOOKING_MATCHING_NOT_READY', 'Booking matching status must be MATCHED or PARTIAL_MATCH before it can be ready for assignment.');
    },
  },
  reopen: {
    from: ['IN_INSPECTION', 'COST_PENDING', 'PENDING_APPROVAL', 'APPROVED', 'PAID', 'CLOSED'],
    successStatus: 200,
    resolveNextStatus(current) {
      if (current.assignmentStatus === 'IN_PROGRESS') return 'IN_INSPECTION';
      if (['ASSIGNED', 'PARTIAL_ASSIGNED', 'COMPLETED'].includes(current.assignmentStatus)) return 'READY_FOR_ASSIGNMENT';
      return 'MATCHING_PENDING';
    },
  },
  close: {
    from: ['COST_PENDING', 'PENDING_APPROVAL', 'APPROVED', 'PAID'],
    successStatus: 200,
    resolveNextStatus: () => 'CLOSED',
    validate(current) { if (current.assignmentStatus !== 'COMPLETED') throw bookingTransitionError('BOOKING_NOT_CLOSABLE', 'Booking assignments must be completed before closing.'); },
    buildPatch({ reason }) { return reason ? { remarks: reason } : {}; },
  },
  'mark-cost-ready': {
    from: ['READY_FOR_ASSIGNMENT', 'IN_INSPECTION', 'COST_PENDING'],
    successStatus: 200,
    resolveNextStatus: (current) => current.bookingStatus === 'READY_FOR_ASSIGNMENT' ? 'COST_PENDING' : current.bookingStatus,
    validate(current) { if (current.costStatus === 'NOT_STARTED') throw bookingTransitionError('BOOKING_COST_NOT_READY', 'Booking must have cost data before it can be marked ready.'); },
    buildPatch() { return { costStatus: 'READY' }; },
  },
  'start-cost-review': {
    from: ['COST_PENDING', 'PENDING_APPROVAL'],
    successStatus: 200,
    resolveNextStatus: () => 'PENDING_APPROVAL',
    validate(current) { if (!['READY', 'REVIEWING', 'FINALIZED'].includes(current.costStatus)) throw bookingTransitionError('BOOKING_COST_NOT_READY', 'Booking cost must be ready before review can start.'); },
    buildPatch() { return { costStatus: 'REVIEWING' }; },
  },
  'finalize-cost': {
    from: ['COST_PENDING', 'PENDING_APPROVAL', 'APPROVED'],
    successStatus: 200,
    resolveNextStatus: (current) => current.bookingStatus === 'COST_PENDING' ? 'PENDING_APPROVAL' : current.bookingStatus,
    validate(current) { if (!['READY', 'REVIEWING', 'FINALIZED'].includes(current.costStatus)) throw bookingTransitionError('BOOKING_COST_NOT_READY', 'Booking cost must be ready or under review before finalization.'); },
    buildPatch() { return { costStatus: 'FINALIZED' }; },
  },
  'move-to-waiting-info': {
    from: ['NEW', 'IMPORTED', 'MATCHING_PENDING', 'READY_FOR_ASSIGNMENT', 'IN_INSPECTION', 'COST_PENDING', 'PENDING_APPROVAL', 'APPROVED', 'PAID', 'CLOSED'],
    successStatus: 200,
    resolveNextStatus: (current) => current.bookingStatus === 'NEW' ? 'IMPORTED' : current.bookingStatus,
    buildPatch() { return { caseStage: 'WAITING_INFO', caseSubstatus: 'PENDING_SUPPLIER_INFO' }; },
  },
  'mark-inspection-active': {
    from: ['READY_FOR_ASSIGNMENT', 'IN_INSPECTION', 'COST_PENDING', 'PENDING_APPROVAL', 'APPROVED'],
    successStatus: 200,
    resolveNextStatus: (current) => ['READY_FOR_ASSIGNMENT', 'COST_PENDING'].includes(current.bookingStatus) ? 'IN_INSPECTION' : current.bookingStatus,
    buildPatch() { return { caseStage: 'INSPECTION_ACTIVE', caseSubstatus: 'INSPECTION_SCHEDULED', evidenceStatus: 'INCOMING' }; },
  },
  'mark-evidence-processing': {
    from: ['IN_INSPECTION', 'COST_PENDING', 'PENDING_APPROVAL', 'APPROVED'],
    successStatus: 200,
    resolveNextStatus: (current) => current.bookingStatus,
    buildPatch() { return { caseStage: 'EVIDENCE_PROCESSING', caseSubstatus: 'PHOTOS_INCOMING', evidenceStatus: 'REVIEWING', cloudUploadStatus: 'IN_PROGRESS', verifycargoStatus: 'IN_PROGRESS', finalizationStatus: 'IN_PROGRESS' }; },
  },
  'mark-final-review': {
    from: ['IN_INSPECTION', 'COST_PENDING', 'PENDING_APPROVAL', 'APPROVED', 'PAID'],
    successStatus: 200,
    resolveNextStatus: (current) => ['IN_INSPECTION', 'COST_PENDING'].includes(current.bookingStatus) ? 'PENDING_APPROVAL' : current.bookingStatus,
    buildPatch() { return { caseStage: 'FINAL_REVIEW', caseSubstatus: 'FINAL_FORM_PENDING', evidenceStatus: 'READY', cloudUploadStatus: 'COMPLETED', verifycargoStatus: 'COMPLETED', finalizationStatus: 'READY' }; },
  },
  'mark-case-completed': {
    from: ['PENDING_APPROVAL', 'APPROVED', 'PAID', 'CLOSED'],
    successStatus: 200,
    resolveNextStatus: () => 'CLOSED',
    buildPatch() { return { caseStage: 'COMPLETED', caseSubstatus: 'DONE', finalizationStatus: 'COMPLETED', doneAt: new Date() }; },
  },
  'request-certificate': {
    from: ['NEW', 'IMPORTED', 'MATCHING_PENDING', 'READY_FOR_ASSIGNMENT', 'IN_INSPECTION', 'COST_PENDING', 'PENDING_APPROVAL', 'APPROVED', 'PAID', 'CLOSED'],
    successStatus: 200,
    resolveNextStatus: (current) => current.bookingStatus,
    buildPatch() {
      return { requestCertificates: true, certificateRequested: true };
    },
  },
  'mark-certificate-received': {
    from: ['NEW', 'IMPORTED', 'MATCHING_PENDING', 'READY_FOR_ASSIGNMENT', 'IN_INSPECTION', 'COST_PENDING', 'PENDING_APPROVAL', 'APPROVED', 'PAID', 'CLOSED'],
    successStatus: 200,
    resolveNextStatus: (current) => current.bookingStatus,
    validate(current) {
      if (!current.requestCertificates && !current.certificateRequested) {
        throw bookingTransitionError('CERTIFICATE_REQUEST_REQUIRED', 'Request the certificate before marking it received.');
      }
    },
    buildPatch() {
      return { requestCertificates: true, certificateRequested: true, certificateReceived: true };
    },
  },
  'mark-certificate-verified': {
    from: ['NEW', 'IMPORTED', 'MATCHING_PENDING', 'READY_FOR_ASSIGNMENT', 'IN_INSPECTION', 'COST_PENDING', 'PENDING_APPROVAL', 'APPROVED', 'PAID', 'CLOSED'],
    successStatus: 200,
    resolveNextStatus: (current) => current.bookingStatus,
    async validate(current) {
      if (!current.certificateReceived) {
        throw bookingTransitionError('CERTIFICATE_RECEIVED_REQUIRED', 'Mark the certificate received before verifying it.');
      }
      const certCount = await prisma.bookingDocument.count({ where: { bookingJobId: current.id, isCertificate: true } });
      if (certCount < 1) {
        throw bookingTransitionError('CERTIFICATE_DOCUMENT_REQUIRED', 'Add at least one certificate document/link before verifying the certificate.');
      }
    },
    buildPatch() {
      return { requestCertificates: true, certificateRequested: true, certificateReceived: true, certificateVerified: true };
    },
  },
};

function evaluateBookingActionAvailability(booking, action) {
  const rule = BOOKING_ACTION_RULES[action];
  if (!rule) return { action, enabled: false, reason: 'Action is not supported.', ...BOOKING_ACTION_METADATA[action] };
  if (!rule.from.includes(booking.bookingStatus)) return { action, enabled: false, reason: `Action ${action} is not allowed when bookingStatus=${booking.bookingStatus}.`, ...BOOKING_ACTION_METADATA[action] };

  if (action === 'request-certificate') {
    if (booking.certificateRequested) return { action, enabled: false, reason: 'Certificate already requested.', ...BOOKING_ACTION_METADATA[action] };
    return { action, enabled: true, nextStatus: rule.resolveNextStatus(booking, {}), reason: null, ...BOOKING_ACTION_METADATA[action] };
  }
  if (action === 'mark-certificate-received') {
    if (!booking.requestCertificates && !booking.certificateRequested) return { action, enabled: false, reason: 'Request the certificate first.', ...BOOKING_ACTION_METADATA[action] };
    if (booking.certificateReceived) return { action, enabled: false, reason: 'Certificate already marked received.', ...BOOKING_ACTION_METADATA[action] };
    return { action, enabled: true, nextStatus: rule.resolveNextStatus(booking, {}), reason: null, ...BOOKING_ACTION_METADATA[action] };
  }
  if (action === 'mark-certificate-verified') {
    if (!booking.certificateReceived) return { action, enabled: false, reason: 'Mark certificate received first.', ...BOOKING_ACTION_METADATA[action] };
    if (booking.certificateVerified) return { action, enabled: false, reason: 'Certificate already verified.', ...BOOKING_ACTION_METADATA[action] };
    const certCount = Array.isArray(booking.documents) ? booking.documents.filter((doc) => doc.isCertificate).length : 0;
    if (certCount < 1) return { action, enabled: false, reason: 'Add at least one certificate document first.', ...BOOKING_ACTION_METADATA[action] };
    return { action, enabled: true, nextStatus: rule.resolveNextStatus(booking, {}), reason: null, ...BOOKING_ACTION_METADATA[action] };
  }

  if (rule.validate && rule.validate.constructor && rule.validate.constructor.name === 'AsyncFunction') {
    return { action, enabled: true, nextStatus: rule.resolveNextStatus(booking, {}), reason: null, ...BOOKING_ACTION_METADATA[action] };
  }
  try {
    if (rule.validate) rule.validate(booking, {});
    const nextStatus = rule.resolveNextStatus(booking, {});
    return { action, enabled: true, nextStatus, reason: null, ...BOOKING_ACTION_METADATA[action] };
  } catch (err) {
    return { action, enabled: false, reason: err.message || 'Action is not available.', ...BOOKING_ACTION_METADATA[action] };
  }
}

function getBookingNextAvailableActions(booking) {
  return Object.keys(BOOKING_ACTION_RULES).map((action) => evaluateBookingActionAvailability(booking, action));
}

module.exports = {
  prisma,
  listBoardRecordCustomValuesByBookingIds,
  bookingTransitionError,
  bookingJobDetailSelect,
  BOOKING_ACTION_RULES,
  getBookingNextAvailableActions,
};
