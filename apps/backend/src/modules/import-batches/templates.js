const { cleanCell, normalizeText, parsePreApproved, splitMultiValue, parseClientStatus, parseDecimal, yesNoBoolean } = require('../../../scripts/import-utils');

function normalizeHeaderKey(value) {
  return normalizeText(value || '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function buildCustomerFieldHeaderMap(definitions = []) {
  const headerMap = new Map();

  for (const definition of definitions) {
    if (!definition || !definition.fieldKey) continue;
    const aliases = [definition.label, ...(toArray(definition.aliasesJson))]
      .map(normalizeHeaderKey)
      .filter(Boolean);

    for (const alias of aliases) {
      if (!headerMap.has(alias)) headerMap.set(alias, definition);
    }
  }

  return headerMap;
}

function extractCustomFieldValues(row, definitions = []) {
  const headerMap = buildCustomerFieldHeaderMap(definitions);
  const customFields = {};
  const recognizedKeys = [];
  const unknownHeaders = [];

  for (const [rawKey, rawValue] of Object.entries(row || {})) {
    const value = cleanCell(rawValue);
    if (!value) continue;
    const matchedDefinition = headerMap.get(normalizeHeaderKey(rawKey));
    if (!matchedDefinition) continue;
    customFields[matchedDefinition.fieldKey] = value;
    recognizedKeys.push(matchedDefinition.fieldKey);
  }

  for (const definition of definitions) {
    if (!definition || !definition.fieldKey) continue;
    if (customFields[definition.fieldKey] !== undefined) continue;
  }

  return {
    customFields,
    customFieldMeta: {
      recognizedKeys: Array.from(new Set(recognizedKeys)),
      unknownHeaders,
    },
  };
}

function cleanIsoDate(value) {
  const raw = cleanCell(value);
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toISOString().slice(0, 10);
}

function previewClientListRow(row) {
  const clientName = cleanCell(row.A || row.client);
  const subAccount = cleanCell(row.B || row.subAccount);
  const accountManagers = splitMultiValue(row.C || row.accountManager);
  const country = cleanCell(row.D || row.country);
  const suppliers = splitMultiValue(row.E || row.suppliers);
  const status = parseClientStatus(row.F || row.status);
  const preApprovedMode = parsePreApproved(row.G || row.preApproved);
  const remarks = cleanCell(row.H || row.remarks);

  const errors = [];
  if (!clientName) errors.push('Missing client name.');

  return {
    sourceRecordKey: clientName || null,
    rawPayloadJson: row,
    normalizedPayloadJson: {
      template: 'CLIENT_LIST',
      clientName,
      clientNormalizedName: clientName ? normalizeText(clientName) : null,
      subAccount,
      subAccountNormalizedName: subAccount ? normalizeText(subAccount) : null,
      accountManagers,
      accountManagerNormalizedNames: accountManagers.map(normalizeText),
      country,
      suppliers,
      supplierNormalizedNames: suppliers.map(normalizeText),
      status,
      preApprovedMode,
      remarks
    },
    validationStatus: errors.length ? 'INVALID' : 'VALID',
    errorMessage: errors.length ? errors.join(' ') : null
  };
}

function previewOfficeStaffRow(row) {
  const fullName = cleanCell(row.C || row.fullName);
  const country = cleanCell(row.B || row.country);
  const position = cleanCell(row.D || row.position);
  const mainTasks = cleanCell(row.E || row.mainTasks);
  const clientAccounts = splitMultiValue(row.F || row.clientAccount);
  const laborContract = yesNoBoolean(row.G || row.laborContract);
  const paymentMethod = cleanCell(row.H || row.paymentMethod);
  const salaryLocal = parseDecimal(row.I || row.salaryLocal);
  const salaryUsd = parseDecimal(row.J || row.salaryUsd);
  const overtimeRule = cleanCell(row.K || row.overtimeRate);

  const errors = [];
  if (!fullName) errors.push('Missing staff full name.');

  return {
    sourceRecordKey: fullName || null,
    rawPayloadJson: row,
    normalizedPayloadJson: {
      template: 'HEADCOUNT_OFFICE_STAFF',
      fullName,
      normalizedFullName: fullName ? normalizeText(fullName) : null,
      country,
      position,
      mainTasks,
      clientAccounts,
      clientAccountNormalizedNames: clientAccounts.map(normalizeText),
      laborContract,
      paymentMethod,
      salaryLocal,
      salaryUsd,
      overtimeRule
    },
    validationStatus: errors.length ? 'INVALID' : 'VALID',
    errorMessage: errors.length ? errors.join(' ') : null
  };
}

function mapInspectorType(value) {
  const v = normalizeText(value);
  if (v.includes('freelancer')) return 'FREELANCER';
  if (v.includes('agent')) return 'AGENT';
  if (v.includes('partner')) return 'PARTNER';
  return 'INSPECTOR';
}

function previewInspectorRow(row) {
  const fullName = cleanCell(row.D || row.name);
  const country = cleanCell(row.B || row.country);
  const city = cleanCell(row.C || row.regionCity);
  const title = cleanCell(row.E || row.title);
  const baseRateRmb = parseDecimal(row.F || row.baseRateRmb);
  const baseRateUsd = parseDecimal(row.G || row.baseRateUsd);
  const overtimeRateRmb = cleanCell(row.H || row.overtimeRateRmb);
  const overtimeRateUsd = cleanCell(row.I || row.overtimeRateUsd);
  const overnightRate = cleanCell(row.J || row.overnightRate);
  const otherBenefit = cleanCell(row.K || row.otherBenefit);

  const errors = [];
  if (!fullName) errors.push('Missing inspector name.');
  if (baseRateRmb == null && baseRateUsd == null) errors.push('Missing both RMB and USD base rates.');

  return {
    sourceRecordKey: fullName || null,
    rawPayloadJson: row,
    normalizedPayloadJson: {
      template: 'HEADCOUNT_INSPECTOR',
      fullName,
      normalizedFullName: fullName ? normalizeText(fullName) : null,
      country,
      city,
      title,
      inspectorType: mapInspectorType(title),
      baseRateRmb,
      baseRateUsd,
      overtimeRateRmb,
      overtimeRateUsd,
      overnightRate,
      otherBenefit
    },
    validationStatus: errors.length ? 'INVALID' : 'VALID',
    errorMessage: errors.length ? errors.join(' ') : null
  };
}

function previewBoardCasesV1Row(row, customerFieldDefinitions = []) {
  const clientName = cleanCell(row.client_name || row.clientName || row.client);
  const bookingNumber = cleanCell(row.booking_number || row.bookingNumber);
  const referenceNo = cleanCell(row.reference_no || row.referenceNo);
  const poNumber = cleanCell(row.po_number || row.poNumber);
  const supplierName = cleanCell(row.supplier_name || row.supplierName);
  const country = cleanCell(row.country);
  const city = cleanCell(row.city);
  const inspectionDate = cleanIsoDate(row.inspection_date || row.inspectionDate);
  const shipmentType = cleanCell(row.shipment_type || row.shipmentType);
  const coordinatorEmail = cleanCell(row.coordinator_email || row.coordinatorEmail);
  const ptOwnerEmail = cleanCell(row.pt_owner_email || row.ptOwnerEmail);
  const currentOwnerEmail = cleanCell(row.current_owner_email || row.currentOwnerEmail);
  const leadInspectorEmail = cleanCell(row.lead_inspector_email || row.leadInspectorEmail);
  const remarks = cleanCell(row.remarks);
  const { customFields, customFieldMeta } = extractCustomFieldValues(row, customerFieldDefinitions);

  const errors = [];
  if (!clientName) errors.push('Missing client_name.');
  if (!bookingNumber) errors.push('Missing booking_number.');

  return {
    sourceRecordKey: bookingNumber || referenceNo || null,
    rawPayloadJson: row,
    normalizedPayloadJson: {
      template: 'BOARD_CASES_V1',
      clientName,
      clientNormalizedName: clientName ? normalizeText(clientName) : null,
      bookingNumber,
      bookingNumberNormalized: bookingNumber ? normalizeText(bookingNumber) : null,
      referenceNo,
      poNumber,
      supplierName,
      country,
      city,
      inspectionDate,
      shipmentType,
      coordinatorEmail,
      coordinatorEmailNormalized: coordinatorEmail ? normalizeText(coordinatorEmail) : null,
      ptOwnerEmail,
      ptOwnerEmailNormalized: ptOwnerEmail ? normalizeText(ptOwnerEmail) : null,
      currentOwnerEmail,
      currentOwnerEmailNormalized: currentOwnerEmail ? normalizeText(currentOwnerEmail) : null,
      leadInspectorEmail,
      leadInspectorEmailNormalized: leadInspectorEmail ? normalizeText(leadInspectorEmail) : null,
      remarks,
      customFields,
      customFieldMeta
    },
    validationStatus: errors.length ? 'INVALID' : 'VALID',
    errorMessage: errors.length ? errors.join(' ') : null
  };
}

function previewTemplateRows({ templateKey, rows, customerFieldDefinitions = [] }) {
  if (!Array.isArray(rows)) throw new Error('rows must be an array');

  if (templateKey === 'CLIENT_LIST') {
    return rows.map(previewClientListRow);
  }

  if (templateKey === 'HEADCOUNT_OFFICE_STAFF') {
    return rows.map(previewOfficeStaffRow);
  }

  if (templateKey === 'HEADCOUNT_INSPECTOR') {
    return rows.map(previewInspectorRow);
  }

  if (templateKey === 'BOARD_CASES_V1') {
    return rows.map((row) => previewBoardCasesV1Row(row, customerFieldDefinitions));
  }

  const err = new Error(`Unsupported templateKey: ${templateKey}`);
  err.code = 'UNSUPPORTED_TEMPLATE_KEY';
  throw err;
}

module.exports = {
  previewTemplateRows,
};
