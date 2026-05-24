const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const { normalizeText } = require('./import-utils');

const prisma = new PrismaClient();
const ORG_ID = process.env.DEFAULT_ORGANIZATION_ID || '1be23524-a64b-4aee-a46a-fd93b0dd77c1';
const REPORT_DIR = path.resolve(__dirname, '../tmp/import-reports');

const USER_ALIAS_MAP = {
  'muoi duong': 'DUONG THI MUOI',
  'yen nguyen': 'NGUYEN THI YEN',
  'patrick pei': 'PATRICK PEI',
  'joy dang': 'DANG THI THUY DUNG (JOY)',
  'quynh quach': 'QUACH THI QUYNH',
  'ngoc anh nguyen': 'NGUYEN THI NGOC ANH',
  'ha hoang': 'HOANG THI HA',
  'hoa le': 'LE THI HOA',
  'sumit jadhav': 'SUMIT JADHAV',
  'linh thuy dang': 'NGUYEN DANG THI THUY LINH',
  'thao nguyen': 'NGUYEN THI PHUONG THAO'
};

const CLIENT_ALIAS_MAP = {
  'dinamex': 'Disnamex',
  'grupo gamas': 'Grupo Gamas',
  'kerry logistics': 'Kerry Logistics',
  'importcargo': 'ImportCargo',
  'coordinando soriana con joy': 'Soriana',
  'taxan – prodensa': 'Taxan',
  'taxan - prodensa': 'Taxan'
};

const IGNORE_CLIENT_ASSIGNMENT_PREFIXES = [
  'ra for ',
  'replace ',
  'coordinando '
];

function readJson(fileName) {
  const fullPath = path.join(REPORT_DIR, fileName);
  return fs.existsSync(fullPath) ? JSON.parse(fs.readFileSync(fullPath, 'utf8')) : [];
}

async function findUserByAlias(rawName) {
  const alias = USER_ALIAS_MAP[normalizeText(rawName)] || rawName;
  const normalized = normalizeText(alias);
  return prisma.user.findFirst({
    where: { organizationId: ORG_ID, normalizedFullName: normalized }
  });
}

async function findClientByAlias(rawClientName) {
  const source = String(rawClientName || '');
  const cleaned = source.replace(/^RA FOR /i, '').replace(/^Coordinando /i, '').replace(/^REPLACE /i, '').trim();
  const alias = CLIENT_ALIAS_MAP[normalizeText(cleaned)] || cleaned;
  const normalized = normalizeText(alias);

  let client = await prisma.client.findFirst({
    where: { organizationId: ORG_ID, normalizedName: normalized }
  });
  if (client) return client;

  const splitCandidates = cleaned.split(/[\/,&]| in India/i).map((s) => s.trim()).filter(Boolean);
  for (const candidate of splitCandidates) {
    const n = normalizeText(CLIENT_ALIAS_MAP[normalizeText(candidate)] || candidate);
    client = await prisma.client.findFirst({ where: { organizationId: ORG_ID, normalizedName: n } });
    if (client) return client;
  }
  return null;
}

async function ensureAssignment({ clientId, clientAccountId = null, userId, role, source }) {
  const existing = await prisma.clientUserAssignment.findFirst({
    where: { organizationId: ORG_ID, clientId, clientAccountId, userId, role }
  });
  if (existing) return existing;
  return prisma.clientUserAssignment.create({
    data: { organizationId: ORG_ID, clientId, clientAccountId, userId, role, source }
  });
}

async function cleanupClientManagers() {
  const unresolved = readJson('client-list-unresolved.json');
  let fixed = 0;
  const still = [];

  for (const row of unresolved) {
    const client = await prisma.client.findFirst({ where: { organizationId: ORG_ID, name: row.client } });
    const user = await findUserByAlias(row.rawName);
    let clientAccount = null;
    if (row.clientAccount) {
      clientAccount = await prisma.clientAccount.findFirst({
        where: { organizationId: ORG_ID, clientId: client?.id || '', normalizedName: normalizeText(row.clientAccount) }
      });
    }

    if (client && user) {
      await ensureAssignment({ clientId: client.id, clientAccountId: clientAccount?.id || null, userId: user.id, role: 'ACCOUNT_MANAGER', source: 'CLEANUP_ALIAS_PASS' });
      fixed += 1;
    } else {
      still.push(row);
    }
  }

  return { fixed, still };
}

async function cleanupOfficeAssignments() {
  const unresolved = readJson('headcount-asia-team-unresolved.json');
  let fixed = 0;
  let ignored = 0;
  const still = [];

  for (const row of unresolved) {
    const normalizedRaw = normalizeText(row.rawClientName || '');
    if (IGNORE_CLIENT_ASSIGNMENT_PREFIXES.some((prefix) => normalizedRaw.startsWith(prefix.trim()))) {
      ignored += 1;
      continue;
    }

    const user = await prisma.user.findFirst({ where: { organizationId: ORG_ID, fullName: row.user } });
    let client = await findClientByAlias(row.rawClientName);

    if (!client && ['grupo gamas', 'importcargo', 'kerry logistics'].includes(normalizedRaw)) {
      client = await prisma.client.create({
        data: {
          organizationId: ORG_ID,
          name: CLIENT_ALIAS_MAP[normalizedRaw] || row.rawClientName,
          normalizedName: normalizeText(CLIENT_ALIAS_MAP[normalizedRaw] || row.rawClientName),
          status: 'ACTIVE',
          notes: 'Created during unresolved import cleanup pass.'
        }
      });
    }

    if (user && client) {
      await ensureAssignment({ clientId: client.id, userId: user.id, role: 'ACCOUNT_MANAGER', source: 'CLEANUP_ALIAS_PASS' });
      fixed += 1;
    } else {
      still.push(row);
    }
  }

  return { fixed, ignored, still };
}

async function main() {
  const clientManagers = await cleanupClientManagers();
  const officeAssignments = await cleanupOfficeAssignments();

  const summary = {
    clientManagersFixed: clientManagers.fixed,
    clientManagersRemaining: clientManagers.still.length,
    officeAssignmentsFixed: officeAssignments.fixed,
    officeAssignmentsIgnored: officeAssignments.ignored,
    officeAssignmentsRemaining: officeAssignments.still.length
  };

  fs.writeFileSync(path.join(REPORT_DIR, 'cleanup-summary.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(REPORT_DIR, 'client-list-unresolved.remaining.json'), JSON.stringify(clientManagers.still, null, 2));
  fs.writeFileSync(path.join(REPORT_DIR, 'headcount-asia-team-unresolved.remaining.json'), JSON.stringify(officeAssignments.still, null, 2));

  console.log(JSON.stringify(summary, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
