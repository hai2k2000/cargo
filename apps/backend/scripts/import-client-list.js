const path = require('path');
const xlsx = require('xlsx');
const { PrismaClient } = require('@prisma/client');
const {
  cleanCell,
  normalizeText,
  parseClientStatus,
  parseClientEntityStatus,
  parsePreApproved,
  splitMultiValue,
  writeJsonReport,
  chunk
} = require('./import-utils');

const prisma = new PrismaClient();
const DEFAULT_FILE = '/root/Client list.xlsx';
const DEFAULT_SHEET = 'accounts - asia (clients)';
const DEFAULT_REPORT_DIR = path.resolve(__dirname, '../tmp/import-reports');
const ORG_CODE = process.env.ORG_CODE || 'DEFAULT';

function getRows(filePath, sheetName) {
  const workbook = xlsx.readFile(filePath);
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Sheet not found: ${sheetName}`);
  }
  return xlsx.utils.sheet_to_json(sheet, { header: 'A', defval: '' });
}

function isDataRow(row) {
  const a = normalizeText(row.A);
  if (!a) return false;
  if (a === 'accounts - asia (clients)') return false;
  if (a === 'accounts active') return false;
  if (a === 'client') return false;
  return true;
}

async function getOrganization() {
  const org = await prisma.organization.findFirst({ where: { code: ORG_CODE } });
  if (!org) {
    throw new Error(`Organization not found for code=${ORG_CODE}`);
  }
  return org;
}

async function upsertClient(tx, organizationId, row) {
  const name = cleanCell(row.A);
  if (!name) return null;

  const normalizedName = normalizeText(name);
  const payload = {
    organizationId,
    name,
    normalizedName,
    country: cleanCell(row.D),
    status: parseClientStatus(row.F),
    notes: cleanCell(row.H)
  };

  const existing = await tx.client.findFirst({
    where: { organizationId, normalizedName }
  });

  if (existing) {
    return tx.client.update({
      where: { id: existing.id },
      data: payload
    });
  }

  return tx.client.create({ data: payload });
}

async function upsertClientAccount(tx, organizationId, client, row) {
  const subAccount = cleanCell(row.B);
  if (!subAccount) return null;

  const normalizedName = normalizeText(subAccount);
  const payload = {
    organizationId,
    clientId: client.id,
    name: subAccount,
    normalizedName,
    status: parseClientStatus(row.F),
    rawSource: 'CLIENT_LIST_XLSX',
    sourceRowRef: cleanCell(row.A)
  };

  const existing = await tx.clientAccount.findFirst({
    where: { organizationId, clientId: client.id, normalizedName }
  });

  if (existing) {
    return tx.clientAccount.update({
      where: { id: existing.id },
      data: payload
    });
  }

  return tx.clientAccount.create({ data: payload });
}

async function upsertClientPolicy(tx, organizationId, client, clientAccount, row) {
  const instructions = cleanCell(row.H);
  const preApprovedMode = parsePreApproved(row.G);

  if (!instructions && preApprovedMode === 'UNKNOWN') return null;

  const existing = await tx.clientPolicy.findFirst({
    where: {
      organizationId,
      clientId: client.id,
      clientAccountId: clientAccount?.id || null,
      scope: clientAccount ? 'CLIENT_ACCOUNT' : 'CLIENT',
      policyType: 'CLIENT_IMPORT_POLICY'
    }
  });

  const payload = {
    organizationId,
    clientId: client.id,
    clientAccountId: clientAccount?.id || null,
    scope: clientAccount ? 'CLIENT_ACCOUNT' : 'CLIENT',
    policyType: 'CLIENT_IMPORT_POLICY',
    preApprovedMode,
    instructions,
    notes: cleanCell(row.H)
  };

  if (existing) {
    return tx.clientPolicy.update({
      where: { id: existing.id },
      data: payload
    });
  }

  return tx.clientPolicy.create({ data: payload });
}

async function upsertPartners(tx, organizationId, client, row) {
  const suppliers = splitMultiValue(row.E);
  for (const companyName of suppliers) {
    const normalizedCompanyName = normalizeText(companyName);
    const existing = await tx.clientPartner.findFirst({
      where: {
        organizationId,
        clientId: client.id,
        partnerType: 'SUPPLIER',
        normalizedCompanyName
      }
    });

    const payload = {
      organizationId,
      clientId: client.id,
      partnerType: 'SUPPLIER',
      companyName,
      normalizedCompanyName,
      status: parseClientEntityStatus(row.F)
    };

    if (existing) {
      await tx.clientPartner.update({
        where: { id: existing.id },
        data: payload
      });
    } else {
      await tx.clientPartner.create({ data: payload });
    }
  }
}

async function attachAccountManagers(tx, organizationId, client, clientAccount, row, unresolved) {
  const names = splitMultiValue(row.C);
  for (const rawName of names) {
    const normalizedFullName = normalizeText(rawName);
    const user = await tx.user.findFirst({
      where: { organizationId, normalizedFullName }
    });

    if (!user) {
      unresolved.push({
        type: 'ACCOUNT_MANAGER_NOT_FOUND',
        client: client.name,
        clientAccount: clientAccount?.name || null,
        rawName
      });
      continue;
    }

    const existing = await tx.clientUserAssignment.findFirst({
      where: {
        organizationId,
        clientId: client.id,
        clientAccountId: clientAccount?.id || null,
        userId: user.id,
        role: 'ACCOUNT_MANAGER'
      }
    });

    if (!existing) {
      await tx.clientUserAssignment.create({
        data: {
          organizationId,
          clientId: client.id,
          clientAccountId: clientAccount?.id || null,
          userId: user.id,
          role: 'ACCOUNT_MANAGER',
          source: 'CLIENT_LIST_IMPORT_V1'
        }
      });
    }
  }
}

async function processRow(tx, organizationId, row, unresolved) {
  const client = await upsertClient(tx, organizationId, row);
  if (!client) return;

  const clientAccount = await upsertClientAccount(tx, organizationId, client, row);
  await upsertClientPolicy(tx, organizationId, client, clientAccount, row);
  await upsertPartners(tx, organizationId, client, row);
  await attachAccountManagers(tx, organizationId, client, clientAccount, row, unresolved);
}

async function main() {
  const filePath = process.argv.find((arg) => arg.endsWith('.xlsx')) || DEFAULT_FILE;
  const dryRun = process.argv.includes('--dry-run');
  const unresolved = [];

  if (!path.isAbsolute(filePath)) {
    throw new Error('Please provide an absolute file path or use the default root file path.');
  }

  const organization = await getOrganization();
  const rows = getRows(filePath, DEFAULT_SHEET).filter(isDataRow);

  console.log(`Importing ${rows.length} rows from ${filePath}`);

  if (dryRun) {
    for (const row of rows.slice(0, 10)) {
      console.log({
        client: cleanCell(row.A),
        subAccount: cleanCell(row.B),
        accountManagers: splitMultiValue(row.C),
        country: cleanCell(row.D),
        suppliers: splitMultiValue(row.E),
        status: parseClientStatus(row.F),
        preApprovedMode: parsePreApproved(row.G)
      });
    }
    console.log('Dry run only. No database writes were applied.');
    return;
  }

  for (const group of chunk(rows, 20)) {
    await prisma.$transaction(async (tx) => {
      for (const row of group) {
        await processRow(tx, organization.id, row, unresolved);
      }
    });
  }

  console.log(`Completed import for ${rows.length} rows.`);
  if (unresolved.length) {
    const reportPath = writeJsonReport(DEFAULT_REPORT_DIR, 'client-list-unresolved.json', unresolved);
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
