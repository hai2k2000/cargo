# Import Schema Next Steps

## 1) Prisma migration draft

After setting `DATABASE_URL`, run:

```bash
npx prisma migrate dev --name add-client-account-policy-staff-assignment
```

If you only want SQL preview first:

```bash
npx prisma migrate diff \
  --from-schema-datamodel prisma/schema.prisma \
  --to-schema-datamodel prisma/schema.prisma \
  --script
```

> Note: the diff command above is only a placeholder shape. For a real before/after diff, compare against the committed pre-change schema or generate the migration from git state.

---

## 2) Backfill normalized fields

Create a script like `scripts/backfill-normalized-fields.js`.

```js
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function normalizeText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

async function main() {
  const clients = await prisma.client.findMany({
    select: { id: true, name: true, organizationId: true }
  });

  for (const row of clients) {
    await prisma.client.update({
      where: { id: row.id },
      data: { normalizedName: normalizeText(row.name) }
    });
  }

  const users = await prisma.user.findMany({
    select: { id: true, fullName: true, organizationId: true }
  });

  for (const row of users) {
    await prisma.user.update({
      where: { id: row.id },
      data: { normalizedFullName: normalizeText(row.fullName) }
    });
  }

  const inspectors = await prisma.inspector.findMany({
    select: { id: true, fullName: true, organizationId: true }
  });

  for (const row of inspectors) {
    await prisma.inspector.update({
      where: { id: row.id },
      data: { normalizedFullName: normalizeText(row.fullName) }
    });
  }

  const partners = await prisma.clientPartner.findMany({
    select: { id: true, companyName: true, organizationId: true }
  });

  for (const row of partners) {
    await prisma.clientPartner.update({
      where: { id: row.id },
      data: { normalizedCompanyName: normalizeText(row.companyName) }
    });
  }

  console.log('Backfill completed');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

---

## 3) Recommended safety improvements before running backfill/import

- wrap updates in batches instead of one-row-at-a-time for large datasets
- add dry-run mode
- print unresolved duplicates before mutating production data
- detect collisions after normalization, e.g. two names collapsing to same normalized value

Example collision check pattern:

```js
function groupByNormalized(rows, field) {
  const map = new Map();
  for (const row of rows) {
    const key = normalizeText(row[field]);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  }
  return [...map.entries()].filter(([, items]) => items.length > 1);
}
```

Run that first for:
- clients.name
- users.fullName
- inspectors.fullName
- clientPartners.companyName

---

## 4) Immediate implementation order

1. Set `DATABASE_URL`
2. Run `npx prisma validate`
3. Generate/apply migration
4. Run backfill script
5. Build importer for:
   - Client list.xlsx
   - HEADCOUNT - ASIA TEAM.xlsx
6. Review unresolved mappings
7. Only then expose full import UI/workflow

---

## 5) Notes about current schema patch

Added models:
- ClientAccount
- ClientPolicy
- StaffProfile
- ClientUserAssignment

Added normalized fields:
- Client.normalizedName
- User.normalizedFullName
- Inspector.normalizedFullName
- ClientPartner.normalizedCompanyName

Added owner links:
- Client.accountManagerUserId
- ClientAccount.accountManagerUserId

This is enough to start importer implementation cleanly.
