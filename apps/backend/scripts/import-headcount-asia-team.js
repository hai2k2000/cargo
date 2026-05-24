const path = require('path');
const xlsx = require('xlsx');
const { PrismaClient } = require('@prisma/client');
const {
  cleanCell,
  normalizeText,
  parseDecimal,
  yesNoBoolean,
  splitMultiValue,
  buildPlaceholderEmail,
  writeJsonReport,
  chunk
} = require('./import-utils');

const prisma = new PrismaClient();
const DEFAULT_FILE = '/root/HEADCOUNT - ASIA TEAM.xlsx';
const OFFICE_SHEET = 'Office Staffs';
const INSPECTOR_SHEET = 'Inspectors';
const DEFAULT_REPORT_DIR = path.resolve(__dirname, '../tmp/import-reports');
const ORG_CODE = process.env.ORG_CODE || 'DEFAULT';
const DEFAULT_EFFECTIVE_FROM = new Date('2026-01-01T00:00:00.000Z');

function mapInspectorType(value) {
  const v = normalizeText(value);
  if (v.includes('freelancer')) return 'FREELANCER';
  if (v.includes('agent')) return 'AGENT';
  if (v.includes('partner')) return 'PARTNER';
  return 'INSPECTOR';
}

function loadRows(filePath, sheetName) {
  const workbook = xlsx.readFile(filePath);
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) throw new Error(`Sheet not found: ${sheetName}`);
  return xlsx.utils.sheet_to_json(sheet, { header: 'A', defval: '' });
}

function isOfficeDataRow(row) {
  return normalizeText(row.C) && normalizeText(row.C) !== 'full name';
}

function isInspectorDataRow(row) {
  return normalizeText(row.D) && normalizeText(row.D) !== 'name';
}

async function getOrganization() {
  const org = await prisma.organization.findFirst({ where: { code: ORG_CODE } });
  if (!org) throw new Error(`Organization not found for code=${ORG_CODE}`);
  return org;
}

function inferUserRole(position) {
  const v = normalizeText(position);
  if (v.includes('finance')) return 'FINANCE';
  if (v.includes('manager')) return 'MANAGER';
  return 'COORDINATOR';
}

async function upsertOfficeUser(tx, organizationId, row) {
  const fullName = cleanCell(row.C);
  if (!fullName) return null;

  const normalizedFullName = normalizeText(fullName);
  const existing = await tx.user.findFirst({
    where: { organizationId, normalizedFullName }
  });

  const email = existing?.email || buildPlaceholderEmail(fullName);
  const payload = {
    organizationId,
    email,
    fullName,
    normalizedFullName,
    title: cleanCell(row.D),
    phone: existing?.phone || null,
    status: existing?.status || 'ACTIVE',
    role: existing?.role || inferUserRole(row.D)
  };

  if (existing) {
    return tx.user.update({
      where: { id: existing.id },
      data: {
        fullName: payload.fullName,
        normalizedFullName: payload.normalizedFullName,
        title: payload.title,
        role: payload.role
      }
    });
  }

  return tx.user.create({ data: payload });
}

async function upsertStaffProfile(tx, organizationId, user, row) {
  const payload = {
    organizationId,
    userId: user.id,
    country: cleanCell(row.B),
    jobTitle: cleanCell(row.D),
    mainTasks: cleanCell(row.E),
    hasLaborContract: yesNoBoolean(row.G),
    paymentMethodDefault: cleanCell(row.H),
    salaryLocal: parseDecimal(row.I),
    salaryUsd: parseDecimal(row.J),
    overtimeRule: cleanCell(row.K)
  };

  const existing = await tx.staffProfile.findFirst({
    where: { organizationId, userId: user.id }
  });

  if (existing) {
    return tx.staffProfile.update({
      where: { id: existing.id },
      data: payload
    });
  }

  return tx.staffProfile.create({ data: payload });
}

async function attachOfficeAssignments(tx, organizationId, user, row, unresolved) {
  const names = splitMultiValue(row.F);
  for (const rawClientName of names) {
    const client = await tx.client.findFirst({
      where: { organizationId, normalizedName: normalizeText(rawClientName) }
    });

    if (!client) {
      unresolved.push({
        type: 'CLIENT_ACCOUNT_NOT_FOUND',
        user: user.fullName,
        rawClientName
      });
      continue;
    }

    const role = normalizeText(row.D).includes('coordinator') ? 'COORDINATOR' : 'ACCOUNT_MANAGER';
    const existing = await tx.clientUserAssignment.findFirst({
      where: {
        organizationId,
        clientId: client.id,
        clientAccountId: null,
        userId: user.id,
        role
      }
    });

    if (!existing) {
      await tx.clientUserAssignment.create({
        data: {
          organizationId,
          clientId: client.id,
          userId: user.id,
          role,
          source: 'HEADCOUNT_OFFICE_IMPORT_V1'
        }
      });
    }
  }
}

async function upsertInspector(tx, organizationId, row) {
  const fullName = cleanCell(row.D);
  if (!fullName) return null;

  const normalizedFullName = normalizeText(fullName);
  const payload = {
    organizationId,
    fullName,
    normalizedFullName,
    inspectorType: mapInspectorType(row.E),
    country: cleanCell(row.B),
    city: cleanCell(row.C),
    status: 'ACTIVE',
    notes: cleanCell(row.K)
  };

  const existing = await tx.inspector.findFirst({
    where: { organizationId, normalizedFullName }
  });

  if (existing) {
    return tx.inspector.update({
      where: { id: existing.id },
      data: payload
    });
  }

  return tx.inspector.create({ data: payload });
}

async function upsertInspectorRate(tx, organizationId, inspector, spec) {
  const unitRate = parseDecimal(spec.base);
  if (unitRate == null) return null;

  const payload = {
    organizationId,
    inspectorId: inspector.id,
    country: inspector.country,
    city: inspector.city,
    rateType: 'PER_DAY',
    currency: spec.currency,
    unitRate,
    otRuleText: [
      cleanCell(spec.overtime) ? `OT: ${cleanCell(spec.overtime)}` : null,
      cleanCell(spec.overnight) ? `Overnight: ${cleanCell(spec.overnight)}` : null,
      cleanCell(spec.notes)
    ].filter(Boolean).join(' | ') || null,
    effectiveFrom: DEFAULT_EFFECTIVE_FROM,
    status: 'ACTIVE'
  };

  const existing = await tx.inspectorRate.findFirst({
    where: {
      organizationId,
      inspectorId: inspector.id,
      currency: spec.currency,
      rateType: 'PER_DAY',
      effectiveFrom: DEFAULT_EFFECTIVE_FROM
    }
  });

  if (existing) {
    return tx.inspectorRate.update({
      where: { id: existing.id },
      data: payload
    });
  }

  return tx.inspectorRate.create({ data: payload });
}

async function processOfficeRow(tx, organizationId, row, unresolved) {
  const user = await upsertOfficeUser(tx, organizationId, row);
  if (!user) return;
  await upsertStaffProfile(tx, organizationId, user, row);
  await attachOfficeAssignments(tx, organizationId, user, row, unresolved);
}

async function processInspectorRow(tx, organizationId, row) {
  const inspector = await upsertInspector(tx, organizationId, row);
  if (!inspector) return;

  await upsertInspectorRate(tx, organizationId, inspector, {
    currency: 'RMB',
    base: row.F,
    overtime: row.H,
    overnight: row.J,
    notes: row.K
  });

  await upsertInspectorRate(tx, organizationId, inspector, {
    currency: 'USD',
    base: row.G,
    overtime: row.I,
    overnight: row.J,
    notes: row.K
  });
}

async function main() {
  const filePath = process.argv.find((arg) => arg.endsWith('.xlsx')) || DEFAULT_FILE;
  const dryRun = process.argv.includes('--dry-run');
  const unresolved = [];

  if (!path.isAbsolute(filePath)) {
    throw new Error('Please provide an absolute file path or use the default root file path.');
  }

  const organization = await getOrganization();
  const officeRows = loadRows(filePath, OFFICE_SHEET).filter(isOfficeDataRow);
  const inspectorRows = loadRows(filePath, INSPECTOR_SHEET).filter(isInspectorDataRow);

  console.log(`Office rows: ${officeRows.length}`);
  console.log(`Inspector rows: ${inspectorRows.length}`);

  if (dryRun) {
    console.log('Office sample:', officeRows.slice(0, 3).map((row) => ({
      fullName: cleanCell(row.C),
      position: cleanCell(row.D),
      country: cleanCell(row.B),
      clientAccounts: splitMultiValue(row.F)
    })));
    console.log('Inspector sample:', inspectorRows.slice(0, 3).map((row) => ({
      fullName: cleanCell(row.D),
      inspectorType: mapInspectorType(row.E),
      country: cleanCell(row.B),
      city: cleanCell(row.C),
      baseRateRmb: parseDecimal(row.F),
      baseRateUsd: parseDecimal(row.G)
    })));
    console.log('Dry run only. No database writes were applied.');
    return;
  }

  for (const group of chunk(officeRows, 20)) {
    await prisma.$transaction(async (tx) => {
      for (const row of group) {
        await processOfficeRow(tx, organization.id, row, unresolved);
      }
    });
  }

  for (const group of chunk(inspectorRows, 20)) {
    await prisma.$transaction(async (tx) => {
      for (const row of group) {
        await processInspectorRow(tx, organization.id, row);
      }
    });
  }

  console.log('HEADCOUNT import completed.');
  if (unresolved.length) {
    const reportPath = writeJsonReport(DEFAULT_REPORT_DIR, 'headcount-asia-team-unresolved.json', unresolved);
    console.log(`Unresolved mappings saved to ${reportPath}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
