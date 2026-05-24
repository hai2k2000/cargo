const { prisma } = require('../../lib/prisma');
const { previewTemplateRows } = require('./templates');

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function validateCustomFieldValue(definition, rawValue) {
  if (rawValue == null || rawValue === '') {
    return definition?.isRequired ? `${definition.label || definition.fieldKey} is required.` : null;
  }

  const dataType = String(definition?.dataType || 'text').toLowerCase();
  if (dataType === 'number' && Number.isNaN(Number(rawValue))) {
    return `${definition.label || definition.fieldKey} must be a number.`;
  }
  if (dataType === 'boolean' && !['true', 'false', 'yes', 'no', '1', '0'].includes(String(rawValue).trim().toLowerCase())) {
    return `${definition.label || definition.fieldKey} must be a boolean.`;
  }
  if (dataType === 'date' && Number.isNaN(new Date(rawValue).getTime())) {
    return `${definition.label || definition.fieldKey} must be a valid date.`;
  }
  if (dataType === 'select') {
    const options = toArray(definition.optionsJson).map((item) => String(item).trim().toLowerCase());
    if (options.length && !options.includes(String(rawValue).trim().toLowerCase())) {
      return `${definition.label || definition.fieldKey} must match one of the configured options.`;
    }
  }

  return null;
}

async function listActiveCustomerFieldDefinitions(tx, { organizationId, customerIds }) {
  if (!customerIds.length) return [];
  return tx.customerFieldDefinition.findMany({
    where: {
      organizationId,
      customerId: { in: customerIds },
      isActive: true,
    },
    orderBy: [{ customerId: 'asc' }, { orderIndex: 'asc' }, { createdAt: 'asc' }],
  });
}

async function listImportBatches({ organizationId, sourceType, importStatus, page, pageSize, skip }) {
  const where = {
    organizationId,
    ...(sourceType ? { sourceType } : {}),
    ...(importStatus ? { importStatus } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.importBatch.count({ where }),
    prisma.importBatch.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
      select: {
        id: true,
        sourceType: true,
        fileName: true,
        fileUrl: true,
        totalRows: true,
        successRows: true,
        errorRows: true,
        importStatus: true,
        startedAt: true,
        completedAt: true,
        summaryJson: true,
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

async function createImportBatch({ organizationId, importedByUserId, payload }) {
  const rows = Array.isArray(payload.rows) ? payload.rows : [];

  const importBatch = await prisma.importBatch.create({
    data: {
      organizationId,
      sourceType: payload.sourceType,
      fileName: payload.fileName || null,
      fileUrl: payload.fileUrl || null,
      totalRows: rows.length,
      successRows: 0,
      errorRows: 0,
      importedByUserId: importedByUserId || null,
      importStatus: 'UPLOADED',
      startedAt: new Date(),
      summaryJson: {
        totalRows: rows.length,
        note: payload.summaryNote || null,
      },
      rows: {
        create: rows.map((row, index) => ({
          organizationId,
          rowNumber: index + 1,
          sourceRecordKey: row.sourceRecordKey || null,
          rawPayloadJson: row.rawPayloadJson || row,
          normalizedPayloadJson: row.normalizedPayloadJson || null,
          validationStatus: row.validationStatus || 'PENDING',
          errorMessage: row.errorMessage || null,
        })),
      },
    },
    select: {
      id: true,
      sourceType: true,
      fileName: true,
      fileUrl: true,
      totalRows: true,
      successRows: true,
      errorRows: true,
      importStatus: true,
      startedAt: true,
      completedAt: true,
      summaryJson: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return importBatch;
}

async function getImportBatchDetail({ organizationId, importBatchId }) {
  const batch = await prisma.importBatch.findFirst({
    where: { id: importBatchId, organizationId },
    select: {
      id: true,
      sourceType: true,
      fileName: true,
      fileUrl: true,
      totalRows: true,
      successRows: true,
      errorRows: true,
      importStatus: true,
      startedAt: true,
      completedAt: true,
      summaryJson: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!batch) {
    const err = new Error('Import batch not found');
    err.code = 'IMPORT_BATCH_NOT_FOUND';
    throw err;
  }

  return batch;
}

async function updateImportBatchRow({ organizationId, importBatchId, rowId, payload }) {
  const existing = await prisma.importBatchRow.findFirst({
    where: { id: rowId, importBatchId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    const err = new Error('Import batch row not found');
    err.code = 'IMPORT_BATCH_ROW_NOT_FOUND';
    throw err;
  }

  return prisma.importBatchRow.update({
    where: { id: rowId },
    data: {
      ...(payload.sourceRecordKey !== undefined ? { sourceRecordKey: payload.sourceRecordKey || null } : {}),
      ...(payload.rawPayloadJson !== undefined ? { rawPayloadJson: payload.rawPayloadJson } : {}),
      ...(payload.normalizedPayloadJson !== undefined ? { normalizedPayloadJson: payload.normalizedPayloadJson } : {}),
      ...(payload.validationStatus !== undefined ? { validationStatus: payload.validationStatus } : {}),
      ...(payload.errorMessage !== undefined ? { errorMessage: payload.errorMessage || null } : {}),
    },
    select: {
      id: true,
      rowNumber: true,
      sourceRecordKey: true,
      rawPayloadJson: true,
      normalizedPayloadJson: true,
      validationStatus: true,
      errorMessage: true,
      linkedBookingJobId: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function createTemplateImportBatch({ organizationId, importedByUserId, payload }) {
  let customerFieldDefinitions = [];
  const customerContextId = typeof payload.customerContextId === 'string' && payload.customerContextId.trim() ? payload.customerContextId.trim() : null;

  if (payload.templateKey === 'BOARD_CASES_V1' && customerContextId) {
    customerFieldDefinitions = await prisma.customerFieldDefinition.findMany({
      where: {
        organizationId,
        customerId: customerContextId,
        isActive: true,
      },
      orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
    });
  }

  const rows = previewTemplateRows({ templateKey: payload.templateKey, rows: payload.rows || [], customerFieldDefinitions });
  const totalRows = rows.length;
  const validRows = rows.filter((row) => row.validationStatus === 'VALID').length;
  const invalidRows = totalRows - validRows;
  const targetStage = typeof payload.targetStage === 'string' && payload.targetStage.trim() ? payload.targetStage.trim().toUpperCase() : null;

  return prisma.importBatch.create({
    data: {
      organizationId,
      sourceType: payload.sourceType || 'MANUAL_BULK',
      fileName: payload.fileName || null,
      fileUrl: payload.fileUrl || null,
      totalRows,
      successRows: validRows,
      errorRows: invalidRows,
      importedByUserId: importedByUserId || null,
      importStatus: 'READY_TO_COMMIT',
      startedAt: new Date(),
      completedAt: new Date(),
      summaryJson: {
        totalRows,
        validRows,
        invalidRows,
        templateKey: payload.templateKey,
        targetStage,
        customerContextId,
        customFieldKeys: customerFieldDefinitions.map((item) => item.fieldKey),
        note: payload.summaryNote || null,
      },
      rows: {
        create: rows.map((row, index) => ({
          organizationId,
          rowNumber: index + 1,
          sourceRecordKey: row.sourceRecordKey || null,
          rawPayloadJson: row.rawPayloadJson || {},
          normalizedPayloadJson: row.normalizedPayloadJson || null,
          validationStatus: row.validationStatus || 'PENDING',
          errorMessage: row.errorMessage || null,
        })),
      },
    },
    select: {
      id: true,
      sourceType: true,
      fileName: true,
      fileUrl: true,
      totalRows: true,
      successRows: true,
      errorRows: true,
      importStatus: true,
      startedAt: true,
      completedAt: true,
      summaryJson: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

function appendError(errors, message) {
  if (message) errors.push(message);
}

async function validateBoardCasesBatch(tx, { organizationId, batch }) {
  const payloads = batch.rows.map((row) => row.normalizedPayloadJson || row.rawPayloadJson || {});
  const bookingNumbers = payloads.map((payload) => payload.bookingNumberNormalized).filter(Boolean);
  const clientNames = payloads.map((payload) => payload.clientNormalizedName).filter(Boolean);
  const userEmails = payloads.flatMap((payload) => [payload.coordinatorEmailNormalized, payload.ptOwnerEmailNormalized, payload.currentOwnerEmailNormalized]).filter(Boolean);
  const inspectorEmails = payloads.map((payload) => payload.leadInspectorEmailNormalized).filter(Boolean);

  const [clients, users, inspectors, existingBookings] = await Promise.all([
    clientNames.length ? tx.client.findMany({ where: { organizationId, normalizedName: { in: Array.from(new Set(clientNames)) } }, select: { id: true, name: true, normalizedName: true } }) : [],
    userEmails.length ? tx.user.findMany({ where: { organizationId, email: { in: Array.from(new Set(userEmails)) } }, select: { id: true, email: true, fullName: true } }) : [],
    inspectorEmails.length ? tx.inspector.findMany({ where: { organizationId, email: { in: Array.from(new Set(inspectorEmails)) } }, select: { id: true, email: true, fullName: true } }) : [],
    bookingNumbers.length ? tx.bookingJob.findMany({ where: { organizationId, OR: Array.from(new Set(bookingNumbers)).map((bookingNumber) => ({ bookingNumber: { equals: bookingNumber, mode: 'insensitive' } })) }, select: { id: true, bookingNumber: true } }) : [],
  ]);

  const clientByNormalizedName = new Map(clients.map((item) => [item.normalizedName, item]));
  const customerFieldDefinitions = await listActiveCustomerFieldDefinitions(tx, {
    organizationId,
    customerIds: clients.map((item) => item.id),
  });
  const customerFieldDefinitionsByCustomerId = customerFieldDefinitions.reduce((acc, item) => {
    if (!acc.has(item.customerId)) acc.set(item.customerId, []);
    acc.get(item.customerId).push(item);
    return acc;
  }, new Map());
  const customerContextId = batch.summaryJson?.customerContextId || null;
  const userByEmail = new Map(users.map((item) => [String(item.email || '').trim().toLowerCase(), item]));
  const inspectorByEmail = new Map(inspectors.map((item) => [String(item.email || '').trim().toLowerCase(), item]));
  const existingBookingSet = new Set(existingBookings.map((item) => String(item.bookingNumber || '').trim().toLowerCase()));
  const fileBookingCounts = bookingNumbers.reduce((acc, value) => {
    acc.set(value, (acc.get(value) || 0) + 1);
    return acc;
  }, new Map());

  let valid = 0;
  let invalid = 0;

  for (const row of batch.rows) {
    const payload = row.normalizedPayloadJson || row.rawPayloadJson || {};
    const errors = [];

    if (!payload.clientName) appendError(errors, 'Missing client_name.');
    if (!payload.bookingNumber) appendError(errors, 'Missing booking_number.');
    if (payload.bookingNumberNormalized && (fileBookingCounts.get(payload.bookingNumberNormalized) || 0) > 1) appendError(errors, 'Duplicate booking_number found in this file.');
    if (payload.bookingNumberNormalized && existingBookingSet.has(payload.bookingNumberNormalized)) appendError(errors, 'booking_number already exists in system.');

    const client = payload.clientNormalizedName ? clientByNormalizedName.get(payload.clientNormalizedName) : null;
    if (payload.clientName && !client) appendError(errors, `Client not found: ${payload.clientName}.`);

    const coordinator = payload.coordinatorEmailNormalized ? userByEmail.get(payload.coordinatorEmailNormalized) : null;
    const ptOwner = payload.ptOwnerEmailNormalized ? userByEmail.get(payload.ptOwnerEmailNormalized) : null;
    const currentOwner = payload.currentOwnerEmailNormalized ? userByEmail.get(payload.currentOwnerEmailNormalized) : null;
    const leadInspector = payload.leadInspectorEmailNormalized ? inspectorByEmail.get(payload.leadInspectorEmailNormalized) : null;

    const fieldDefinitions = client?.id ? (customerFieldDefinitionsByCustomerId.get(client.id) || []) : [];
    const customFields = payload.customFields && typeof payload.customFields === 'object' ? payload.customFields : {};

    if (customerContextId && client?.id && client.id !== customerContextId) appendError(errors, 'Row client does not match selected customer context.');

    for (const definition of fieldDefinitions) {
      const validationError = validateCustomFieldValue(definition, customFields[definition.fieldKey]);
      if (validationError) appendError(errors, validationError);
    }

    if (payload.coordinatorEmail && !coordinator) appendError(errors, `Coordinator email not found: ${payload.coordinatorEmail}.`);
    if (payload.ptOwnerEmail && !ptOwner) appendError(errors, `PT owner email not found: ${payload.ptOwnerEmail}.`);
    if (payload.currentOwnerEmail && !currentOwner) appendError(errors, `Current owner email not found: ${payload.currentOwnerEmail}.`);
    if (payload.leadInspectorEmail && !leadInspector) appendError(errors, `Lead inspector email not found: ${payload.leadInspectorEmail}.`);

    const normalizedPayloadJson = {
      ...payload,
      clientId: client?.id || null,
      coordinatorUserId: coordinator?.id || null,
      raPtOwnerUserId: ptOwner?.id || null,
      currentOwnerUserId: currentOwner?.id || null,
      leadInspectorId: leadInspector?.id || null,
      customFields,
      customFieldDefinitions: fieldDefinitions.map((definition) => ({
        fieldKey: definition.fieldKey,
        label: definition.label,
        dataType: definition.dataType,
        isRequired: definition.isRequired,
        orderIndex: definition.orderIndex,
      })),
    };

    await tx.importBatchRow.update({
      where: { id: row.id },
      data: {
        normalizedPayloadJson,
        validationStatus: errors.length ? 'INVALID' : 'VALID',
        errorMessage: errors.length ? errors.join(' ') : null,
      },
    });

    if (errors.length) invalid += 1;
    else valid += 1;
  }

  return {
    valid,
    invalid,
    importStatus: 'READY_TO_COMMIT',
    validationSummary: {
      templateKey: 'BOARD_CASES_V1',
      duplicateInFile: Array.from(fileBookingCounts.entries()).filter(([, count]) => count > 1).map(([bookingNumber, count]) => ({ bookingNumber, count })),
      duplicateInSystem: Array.from(existingBookingSet),
    },
  };
}

async function validateImportBatch({ organizationId, importBatchId }) {
  const batch = await prisma.importBatch.findFirst({
    where: { id: importBatchId, organizationId },
    include: { rows: { orderBy: { rowNumber: 'asc' } } },
  });

  if (!batch) {
    const err = new Error('Import batch not found');
    err.code = 'IMPORT_BATCH_NOT_FOUND';
    throw err;
  }

  const templateKey = batch.summaryJson?.templateKey || batch.rows[0]?.normalizedPayloadJson?.template || null;

  const result = await prisma.$transaction(async (tx) => {
    await tx.importBatch.update({
      where: { id: importBatchId },
      data: {
        importStatus: 'VALIDATING',
      },
    });

    let validated;

    if (templateKey === 'BOARD_CASES_V1') {
      validated = await validateBoardCasesBatch(tx, { organizationId, batch });
    } else {
      let valid = 0;
      let invalid = 0;

      for (const row of batch.rows) {
        const payload = row.normalizedPayloadJson || row.rawPayloadJson || {};
        const bookingNumber = payload.bookingNumber || payload.booking_number || payload.BookingNumber;

        if (!bookingNumber) {
          await tx.importBatchRow.update({
            where: { id: row.id },
            data: {
              validationStatus: 'INVALID',
              errorMessage: 'Missing booking number in row payload.',
            },
          });
          invalid += 1;
          continue;
        }

        await tx.importBatchRow.update({
          where: { id: row.id },
          data: {
            validationStatus: 'VALID',
            errorMessage: null,
          },
        });
        valid += 1;
      }

      validated = {
        valid,
        invalid,
        importStatus: 'READY_TO_COMMIT',
        validationSummary: {
          templateKey,
        },
      };
    }

    await tx.importBatch.update({
      where: { id: importBatchId },
      data: {
        totalRows: batch.rows.length,
        successRows: validated.valid,
        errorRows: validated.invalid,
        importStatus: validated.importStatus,
        completedAt: new Date(),
        summaryJson: {
          ...(batch.summaryJson || {}),
          validation: {
            valid: validated.valid,
            invalid: validated.invalid,
            ...(validated.validationSummary || {}),
          },
        },
      },
    });

    return {
      importBatchId,
      validRows: validated.valid,
      invalidRows: validated.invalid,
      importStatus: validated.importStatus,
      templateKey,
    };
  });

  return result;
}

async function listImportBatchRows({ organizationId, importBatchId, validationStatus, page, pageSize, skip }) {
  const existing = await prisma.importBatch.findFirst({
    where: { id: importBatchId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    const err = new Error('Import batch not found');
    err.code = 'IMPORT_BATCH_NOT_FOUND';
    throw err;
  }

  const where = {
    organizationId,
    importBatchId,
    ...(validationStatus ? { validationStatus } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.importBatchRow.count({ where }),
    prisma.importBatchRow.findMany({
      where,
      orderBy: { rowNumber: 'asc' },
      skip,
      take: pageSize,
      select: {
        id: true,
        rowNumber: true,
        sourceRecordKey: true,
        rawPayloadJson: true,
        normalizedPayloadJson: true,
        validationStatus: true,
        errorMessage: true,
        linkedBookingJobId: true,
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

module.exports = {
  listImportBatches,
  createImportBatch,
  createTemplateImportBatch,
  getImportBatchDetail,
  listImportBatchRows,
  updateImportBatchRow,
  validateImportBatch,
};
