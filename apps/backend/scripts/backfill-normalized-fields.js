const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function normalizeText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function groupCollisions(rows, field) {
  const map = new Map();
  for (const row of rows) {
    const raw = row[field];
    const key = normalizeText(raw);
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push({ id: row.id, value: raw, organizationId: row.organizationId });
  }
  return [...map.entries()].filter(([, items]) => items.length > 1);
}

async function previewCollisions() {
  const [clients, users, inspectors, partners] = await Promise.all([
    prisma.client.findMany({ select: { id: true, name: true, organizationId: true } }),
    prisma.user.findMany({ select: { id: true, fullName: true, organizationId: true } }),
    prisma.inspector.findMany({ select: { id: true, fullName: true, organizationId: true } }),
    prisma.clientPartner.findMany({ select: { id: true, companyName: true, organizationId: true } })
  ]);

  const checks = [
    ['clients.name', groupCollisions(clients, 'name')],
    ['users.fullName', groupCollisions(users, 'fullName')],
    ['inspectors.fullName', groupCollisions(inspectors, 'fullName')],
    ['clientPartners.companyName', groupCollisions(partners, 'companyName')]
  ];

  let hasCollision = false;
  for (const [label, collisions] of checks) {
    if (!collisions.length) continue;
    hasCollision = true;
    console.log(`\n[collision] ${label}`);
    for (const [key, items] of collisions) {
      console.log(`  normalized="${key}"`);
      for (const item of items) {
        console.log(`    - org=${item.organizationId} id=${item.id} value=${item.value}`);
      }
    }
  }

  if (!hasCollision) {
    console.log('No normalization collisions detected.');
  }
}

async function backfillClients() {
  const rows = await prisma.client.findMany({ select: { id: true, name: true } });
  for (const row of rows) {
    await prisma.client.update({
      where: { id: row.id },
      data: { normalizedName: normalizeText(row.name) }
    });
  }
  console.log(`Backfilled clients: ${rows.length}`);
}

async function backfillUsers() {
  const rows = await prisma.user.findMany({ select: { id: true, fullName: true } });
  for (const row of rows) {
    await prisma.user.update({
      where: { id: row.id },
      data: { normalizedFullName: normalizeText(row.fullName) }
    });
  }
  console.log(`Backfilled users: ${rows.length}`);
}

async function backfillInspectors() {
  const rows = await prisma.inspector.findMany({ select: { id: true, fullName: true } });
  for (const row of rows) {
    await prisma.inspector.update({
      where: { id: row.id },
      data: { normalizedFullName: normalizeText(row.fullName) }
    });
  }
  console.log(`Backfilled inspectors: ${rows.length}`);
}

async function backfillPartners() {
  const rows = await prisma.clientPartner.findMany({ select: { id: true, companyName: true } });
  for (const row of rows) {
    await prisma.clientPartner.update({
      where: { id: row.id },
      data: { normalizedCompanyName: normalizeText(row.companyName) }
    });
  }
  console.log(`Backfilled client partners: ${rows.length}`);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has('--dry-run');
  const skipCollisionCheck = args.has('--skip-collision-check');

  if (!skipCollisionCheck) {
    await previewCollisions();
  }

  if (dryRun) {
    console.log('Dry run only. No database updates were applied.');
    return;
  }

  await backfillClients();
  await backfillUsers();
  await backfillInspectors();
  await backfillPartners();

  console.log('Normalized field backfill completed.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
