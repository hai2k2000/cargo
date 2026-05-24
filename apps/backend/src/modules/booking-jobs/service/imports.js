const { prisma } = require('../lib');

function resolveImportedCasePlacement(targetStage) {
  switch (String(targetStage || 'INTAKE').toUpperCase()) {
    case 'WAITING_INFO':
      return { caseStage: 'WAITING_INFO', caseSubstatus: 'PENDING_SUPPLIER_INFO' };
    case 'INSPECTION_ACTIVE':
      return { caseStage: 'INSPECTION_ACTIVE', caseSubstatus: 'INSPECTION_SCHEDULED', evidenceStatus: 'INCOMING' };
    case 'EVIDENCE_PROCESSING':
      return { caseStage: 'EVIDENCE_PROCESSING', caseSubstatus: 'PHOTOS_INCOMING', evidenceStatus: 'REVIEWING', cloudUploadStatus: 'IN_PROGRESS', verifycargoStatus: 'IN_PROGRESS', finalizationStatus: 'IN_PROGRESS' };
    case 'FINAL_REVIEW':
      return { caseStage: 'FINAL_REVIEW', caseSubstatus: 'FINAL_FORM_PENDING', evidenceStatus: 'READY', cloudUploadStatus: 'COMPLETED', verifycargoStatus: 'COMPLETED', finalizationStatus: 'READY' };
    case 'COMPLETED':
      return { caseStage: 'COMPLETED', caseSubstatus: 'DONE', finalizationStatus: 'COMPLETED', doneAt: new Date() };
    case 'INTAKE':
    default:
      return { caseStage: 'INTAKE', caseSubstatus: 'NEW_REQUEST' };
  }
}

async function commitBookingImportBatch(tx, { organizationId, batch }) {
  let successRows = 0;
  let errorRows = 0;
  const createdBookingIds = [];

  for (const row of batch.rows) {
    const payload = row.normalizedPayloadJson || row.rawPayloadJson || {};
    const bookingNumber = payload.bookingNumber || payload.booking_number || payload.BookingNumber;
    const clientName = payload.clientName || payload.client_name || payload.ClientName || 'Imported Client';

    if (!bookingNumber) {
      await tx.importBatchRow.update({ where: { id: row.id }, data: { validationStatus: 'INVALID', errorMessage: 'Missing booking number in row payload.' } });
      errorRows += 1;
      continue;
    }

    let client = await tx.client.findFirst({ where: { organizationId, name: clientName }, select: { id: true } });
    if (!client) client = await tx.client.create({ data: { organizationId, name: clientName, status: 'ACTIVE' }, select: { id: true } });

    const booking = await tx.bookingJob.create({ data: { organizationId, clientId: client.id, bookingNumber, referenceNo: payload.referenceNo || payload.reference_no || null, sourceReference: payload.sourceReference || payload.source_reference || row.sourceRecordKey || null, country: payload.country || null, city: payload.city || null, inspectionDateLast: payload.inspectionDateLast || payload.inspection_date_last || null, totalItems: payload.totalItems ?? payload.total_items ?? null, totalContainers: payload.totalContainers ?? payload.total_containers ?? null, bookingStatus: 'IMPORTED', matchingStatus: row.validationStatus === 'MATCHED' ? 'MATCHED' : 'NOT_CHECKED', assignmentStatus: 'NOT_ASSIGNED', approvalStatus: 'NOT_SUBMITTED', costStatus: 'NOT_STARTED', riskLevel: 'LOW', createdFromImportBatchId: batch.id }, select: { id: true } });

    await tx.bookingJobSourceLink.create({ data: { organizationId, bookingJobId: booking.id, sourceType: batch.sourceType, sourceRecordKey: row.sourceRecordKey || bookingNumber, importBatchId: batch.id, rawPayloadJson: row.rawPayloadJson, normalizedPayloadJson: row.normalizedPayloadJson } });
    await tx.importBatchRow.update({ where: { id: row.id }, data: { linkedBookingJobId: booking.id, validationStatus: row.validationStatus === 'INVALID' ? 'INVALID' : 'MATCHED', errorMessage: null } });
    createdBookingIds.push(booking.id);
    successRows += 1;
  }

  return { successRows, errorRows, createdBookingIds };
}

async function commitBoardCasesBatch(tx, { organizationId, batch }) {
  let successRows = 0;
  let errorRows = 0;
  const createdBookingIds = [];
  const lanePlacement = resolveImportedCasePlacement(batch.summaryJson?.targetStage);

  for (const row of batch.rows) {
    const payload = row.normalizedPayloadJson || {};
    if (row.validationStatus === 'INVALID') {
      errorRows += 1;
      continue;
    }

    if (!payload.clientId || !payload.bookingNumber) {
      await tx.importBatchRow.update({ where: { id: row.id }, data: { validationStatus: 'INVALID', errorMessage: 'Row has not been validated for BOARD_CASES_V1.' } });
      errorRows += 1;
      continue;
    }

    const duplicate = await tx.bookingJob.findFirst({ where: { organizationId, bookingNumber: { equals: payload.bookingNumber, mode: 'insensitive' } }, select: { id: true } });
    if (duplicate) {
      await tx.importBatchRow.update({ where: { id: row.id }, data: { validationStatus: 'INVALID', errorMessage: 'booking_number already exists in system.' } });
      errorRows += 1;
      continue;
    }

    const booking = await tx.bookingJob.create({
      data: {
        organizationId,
        clientId: payload.clientId,
        coordinatorUserId: payload.coordinatorUserId || null,
        raPtOwnerUserId: payload.raPtOwnerUserId || null,
        currentOwnerUserId: payload.currentOwnerUserId || null,
        leadInspectorId: payload.leadInspectorId || null,
        bookingNumber: payload.bookingNumber,
        referenceNo: payload.referenceNo || null,
        sourceReference: payload.referenceNo || payload.poNumber || row.sourceRecordKey || payload.bookingNumber,
        supplierName: payload.supplierName || null,
        poNumber: payload.poNumber || null,
        shipmentType: payload.shipmentType || null,
        country: payload.country || null,
        city: payload.city || null,
        inspectionDateLast: payload.inspectionDate ? new Date(`${payload.inspectionDate}T00:00:00.000Z`) : null,
        caseStage: lanePlacement.caseStage,
        caseSubstatus: lanePlacement.caseSubstatus,
        evidenceStatus: lanePlacement.evidenceStatus,
        cloudUploadStatus: lanePlacement.cloudUploadStatus,
        verifycargoStatus: lanePlacement.verifycargoStatus,
        finalizationStatus: lanePlacement.finalizationStatus,
        doneAt: lanePlacement.doneAt,
        bookingStatus: 'IMPORTED',
        matchingStatus: 'NOT_CHECKED',
        assignmentStatus: 'NOT_ASSIGNED',
        approvalStatus: 'NOT_SUBMITTED',
        costStatus: 'NOT_STARTED',
        riskLevel: 'LOW',
        remarks: payload.remarks || null,
        customFieldsJson: payload.customFields && typeof payload.customFields === 'object' ? payload.customFields : null,
        createdFromImportBatchId: batch.id,
      },
      select: { id: true },
    });

    await tx.bookingJobSourceLink.create({
      data: {
        organizationId,
        bookingJobId: booking.id,
        sourceType: batch.sourceType,
        sourceRecordKey: row.sourceRecordKey || payload.bookingNumber,
        importBatchId: batch.id,
        rawPayloadJson: row.rawPayloadJson,
        normalizedPayloadJson: row.normalizedPayloadJson,
      },
    });

    await tx.importBatchRow.update({
      where: { id: row.id },
      data: { linkedBookingJobId: booking.id, validationStatus: 'MATCHED', errorMessage: null },
    });

    createdBookingIds.push(booking.id);
    successRows += 1;
  }

  return { successRows, errorRows, createdBookingIds };
}

async function commitClientListBatch(tx, { organizationId, batch }) {
  let successRows = 0;
  let errorRows = 0;
  const touchedClientIds = [];
  const unresolved = [];

  for (const row of batch.rows) {
    const payload = row.normalizedPayloadJson || {};
    if (!payload.clientName) {
      await tx.importBatchRow.update({ where: { id: row.id }, data: { validationStatus: 'INVALID', errorMessage: 'Missing client name.' } });
      errorRows += 1;
      continue;
    }

    let client = await tx.client.findFirst({ where: { organizationId, normalizedName: payload.clientNormalizedName } });
    if (client) {
      client = await tx.client.update({ where: { id: client.id }, data: { name: payload.clientName, normalizedName: payload.clientNormalizedName, country: payload.country || null, status: payload.status || 'ACTIVE', notes: payload.remarks || null } });
    } else {
      client = await tx.client.create({ data: { organizationId, name: payload.clientName, normalizedName: payload.clientNormalizedName, country: payload.country || null, status: payload.status || 'ACTIVE', notes: payload.remarks || null } });
    }

    let clientAccount = null;
    if (payload.subAccount && payload.subAccountNormalizedName) {
      clientAccount = await tx.clientAccount.findFirst({ where: { organizationId, clientId: client.id, normalizedName: payload.subAccountNormalizedName } });
      if (clientAccount) {
        clientAccount = await tx.clientAccount.update({ where: { id: clientAccount.id }, data: { name: payload.subAccount, normalizedName: payload.subAccountNormalizedName, status: payload.status || 'ACTIVE', rawSource: 'IMPORT_BATCH_TEMPLATE', sourceRowRef: payload.clientName } });
      } else {
        clientAccount = await tx.clientAccount.create({ data: { organizationId, clientId: client.id, name: payload.subAccount, normalizedName: payload.subAccountNormalizedName, status: payload.status || 'ACTIVE', rawSource: 'IMPORT_BATCH_TEMPLATE', sourceRowRef: payload.clientName } });
      }
    }

    if (payload.preApprovedMode || payload.remarks) {
      const existingPolicy = await tx.clientPolicy.findFirst({ where: { organizationId, clientId: client.id, clientAccountId: clientAccount?.id || null, scope: clientAccount ? 'CLIENT_ACCOUNT' : 'CLIENT', policyType: 'CLIENT_IMPORT_POLICY' } });
      const policyData = { organizationId, clientId: client.id, clientAccountId: clientAccount?.id || null, scope: clientAccount ? 'CLIENT_ACCOUNT' : 'CLIENT', policyType: 'CLIENT_IMPORT_POLICY', preApprovedMode: payload.preApprovedMode || 'UNKNOWN', instructions: payload.remarks || null, notes: payload.remarks || null };
      if (existingPolicy) {
        await tx.clientPolicy.update({ where: { id: existingPolicy.id }, data: policyData });
      } else {
        await tx.clientPolicy.create({ data: policyData });
      }
    }

    for (const supplierName of payload.suppliers || []) {
      const normalizedCompanyName = supplierName ? supplierName.toLowerCase().trim() : null;
      if (!normalizedCompanyName) continue;
      const existingPartner = await tx.clientPartner.findFirst({ where: { organizationId, clientId: client.id, partnerType: 'SUPPLIER', normalizedCompanyName } });
      const partnerData = { organizationId, clientId: client.id, partnerType: 'SUPPLIER', companyName: supplierName, normalizedCompanyName, status: payload.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE' };
      if (existingPartner) {
        await tx.clientPartner.update({ where: { id: existingPartner.id }, data: partnerData });
      } else {
        await tx.clientPartner.create({ data: partnerData });
      }
    }

    for (const managerName of payload.accountManagers || []) {
      const normalizedFullName = managerName ? managerName.toLowerCase().trim() : null;
      if (!normalizedFullName) continue;
      const user = await tx.user.findFirst({ where: { organizationId, normalizedFullName } });
      if (!user) {
        unresolved.push({ rowNumber: row.rowNumber, type: 'ACCOUNT_MANAGER_NOT_FOUND', value: managerName, clientName: payload.clientName });
        continue;
      }
      const existingAssignment = await tx.clientUserAssignment.findFirst({ where: { organizationId, clientId: client.id, clientAccountId: clientAccount?.id || null, userId: user.id, role: 'ACCOUNT_MANAGER' } });
      if (!existingAssignment) {
        await tx.clientUserAssignment.create({ data: { organizationId, clientId: client.id, clientAccountId: clientAccount?.id || null, userId: user.id, role: 'ACCOUNT_MANAGER', source: 'IMPORT_BATCH_TEMPLATE' } });
      }
    }

    await tx.importBatchRow.update({ where: { id: row.id }, data: { validationStatus: 'MATCHED', errorMessage: null } });
    touchedClientIds.push(client.id);
    successRows += 1;
  }

  return { successRows, errorRows, touchedClientIds, unresolved };
}

async function commitHeadcountOfficeBatch(tx, { organizationId, batch }) {
  let successRows = 0;
  let errorRows = 0;
  const touchedUserIds = [];
  const unresolved = [];

  for (const row of batch.rows) {
    const payload = row.normalizedPayloadJson || {};
    if (!payload.fullName || !payload.normalizedFullName) {
      await tx.importBatchRow.update({ where: { id: row.id }, data: { validationStatus: 'INVALID', errorMessage: 'Missing staff full name.' } });
      errorRows += 1;
      continue;
    }

    let user = await tx.user.findFirst({ where: { organizationId, normalizedFullName: payload.normalizedFullName } });
    const role = String(payload.position || '').toLowerCase().includes('finance') ? 'FINANCE' : (String(payload.position || '').toLowerCase().includes('manager') ? 'MANAGER' : 'COORDINATOR');
    const email = user?.email || `${payload.normalizedFullName.replace(/[^a-z0-9]+/g, '.')}@placeholder.local`;
    if (user) {
      user = await tx.user.update({ where: { id: user.id }, data: { fullName: payload.fullName, normalizedFullName: payload.normalizedFullName, title: payload.position || null, role } });
    } else {
      user = await tx.user.create({ data: { organizationId, email, fullName: payload.fullName, normalizedFullName: payload.normalizedFullName, title: payload.position || null, role, status: 'ACTIVE' } });
    }

    const existingProfile = await tx.staffProfile.findFirst({ where: { organizationId, userId: user.id } });
    const profileData = { organizationId, userId: user.id, country: payload.country || null, jobTitle: payload.position || null, mainTasks: payload.mainTasks || null, hasLaborContract: payload.laborContract ?? null, paymentMethodDefault: payload.paymentMethod || null, salaryLocal: payload.salaryLocal ?? null, salaryUsd: payload.salaryUsd ?? null, overtimeRule: payload.overtimeRule || null };
    if (existingProfile) {
      await tx.staffProfile.update({ where: { id: existingProfile.id }, data: profileData });
    } else {
      await tx.staffProfile.create({ data: profileData });
    }

    for (const rawClientName of payload.clientAccounts || []) {
      const client = await tx.client.findFirst({ where: { organizationId, normalizedName: rawClientName.toLowerCase().trim() } });
      if (!client) {
        unresolved.push({ rowNumber: row.rowNumber, type: 'CLIENT_ACCOUNT_NOT_FOUND', value: rawClientName, fullName: payload.fullName });
        continue;
      }
      const assignmentRole = String(payload.position || '').toLowerCase().includes('coordinator') ? 'COORDINATOR' : 'ACCOUNT_MANAGER';
      const existingAssignment = await tx.clientUserAssignment.findFirst({ where: { organizationId, clientId: client.id, clientAccountId: null, userId: user.id, role: assignmentRole } });
      if (!existingAssignment) {
        await tx.clientUserAssignment.create({ data: { organizationId, clientId: client.id, userId: user.id, role: assignmentRole, source: 'IMPORT_BATCH_TEMPLATE' } });
      }
    }

    await tx.importBatchRow.update({ where: { id: row.id }, data: { validationStatus: 'MATCHED', errorMessage: null } });
    touchedUserIds.push(user.id);
    successRows += 1;
  }

  return { successRows, errorRows, touchedUserIds, unresolved };
}

async function commitHeadcountInspectorBatch(tx, { organizationId, batch }) {
  let successRows = 0;
  let errorRows = 0;
  const touchedInspectorIds = [];

  for (const row of batch.rows) {
    const payload = row.normalizedPayloadJson || {};
    if (!payload.fullName || !payload.normalizedFullName) {
      await tx.importBatchRow.update({ where: { id: row.id }, data: { validationStatus: 'INVALID', errorMessage: 'Missing inspector name.' } });
      errorRows += 1;
      continue;
    }

    let inspector = await tx.inspector.findFirst({ where: { organizationId, normalizedFullName: payload.normalizedFullName } });
    const inspectorData = { organizationId, fullName: payload.fullName, normalizedFullName: payload.normalizedFullName, inspectorType: payload.inspectorType || 'INSPECTOR', country: payload.country || null, city: payload.city || null, status: 'ACTIVE', notes: payload.otherBenefit || null };
    if (inspector) {
      inspector = await tx.inspector.update({ where: { id: inspector.id }, data: inspectorData });
    } else {
      inspector = await tx.inspector.create({ data: inspectorData });
    }

    const rateSpecs = [
      { currency: 'RMB', unitRate: payload.baseRateRmb, overtime: payload.overtimeRateRmb },
      { currency: 'USD', unitRate: payload.baseRateUsd, overtime: payload.overtimeRateUsd },
    ];

    for (const spec of rateSpecs) {
      if (spec.unitRate == null) continue;
      const existingRate = await tx.inspectorRate.findFirst({ where: { organizationId, inspectorId: inspector.id, currency: spec.currency, rateType: 'PER_DAY', effectiveFrom: new Date('2026-01-01T00:00:00.000Z') } });
      const rateData = { organizationId, inspectorId: inspector.id, country: payload.country || null, city: payload.city || null, rateType: 'PER_DAY', currency: spec.currency, unitRate: spec.unitRate, otRuleText: [spec.overtime ? `OT: ${spec.overtime}` : null, payload.overnightRate ? `Overnight: ${payload.overnightRate}` : null, payload.otherBenefit || null].filter(Boolean).join(' | ') || null, effectiveFrom: new Date('2026-01-01T00:00:00.000Z'), status: 'ACTIVE' };
      if (existingRate) {
        await tx.inspectorRate.update({ where: { id: existingRate.id }, data: rateData });
      } else {
        await tx.inspectorRate.create({ data: rateData });
      }
    }

    await tx.importBatchRow.update({ where: { id: row.id }, data: { validationStatus: 'MATCHED', errorMessage: null } });
    touchedInspectorIds.push(inspector.id);
    successRows += 1;
  }

  return { successRows, errorRows, touchedInspectorIds };
}

async function commitImportBatch({ organizationId, importBatchId }) {
  const batch = await prisma.importBatch.findFirst({ where: { id: importBatchId, organizationId }, include: { rows: { orderBy: { rowNumber: 'asc' } } } });
  if (!batch) { const err = new Error('Import batch not found'); err.code = 'IMPORT_BATCH_NOT_FOUND'; throw err; }

  return prisma.$transaction(async (tx) => {
    const templateKey = batch.summaryJson?.templateKey || batch.rows[0]?.normalizedPayloadJson?.template || null;
    let result;

    if (templateKey === 'CLIENT_LIST') {
      result = await commitClientListBatch(tx, { organizationId, batch });
    } else if (templateKey === 'HEADCOUNT_OFFICE_STAFF') {
      result = await commitHeadcountOfficeBatch(tx, { organizationId, batch });
    } else if (templateKey === 'HEADCOUNT_INSPECTOR') {
      result = await commitHeadcountInspectorBatch(tx, { organizationId, batch });
    } else if (templateKey === 'BOARD_CASES_V1') {
      result = await commitBoardCasesBatch(tx, { organizationId, batch });
    } else {
      result = await commitBookingImportBatch(tx, { organizationId, batch });
    }

    await tx.importBatch.update({ where: { id: batch.id }, data: { importStatus: 'IMPORTED', successRows: result.successRows, errorRows: result.errorRows, completedAt: new Date(), summaryJson: { ...(batch.summaryJson || {}), committed: true, ...result } } });
    return { importBatchId: batch.id, templateKey, ...result };
  });
}

module.exports = { commitImportBatch };
