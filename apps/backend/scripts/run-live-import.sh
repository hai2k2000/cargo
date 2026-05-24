#!/usr/bin/env bash
set -euo pipefail

set -a
source /root/.openclaw/workspace/cargo/.env.backend
set +a

cd /root/.openclaw/workspace/cargo/apps/backend

npx prisma validate --schema prisma/schema.prisma
npx prisma generate --schema prisma/schema.prisma
npx prisma migrate deploy --schema prisma/schema.prisma
node scripts/backfill-normalized-fields.js --dry-run

ORG_CODE="$(node - <<'NODE'
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const row = await prisma.organization.findFirst({ select: { code: true } });
  process.stdout.write(row?.code || '');
  await prisma.$disconnect();
})();
NODE
)"

echo "ORG_CODE=$ORG_CODE"
ORG_CODE="$ORG_CODE" node scripts/import-client-list.js
ORG_CODE="$ORG_CODE" node scripts/import-headcount-asia-team.js

systemctl restart cargo-backend.service
systemctl restart cargo-frontend.service
systemctl --no-pager --full status cargo-backend.service cargo-frontend.service | sed -n '1,140p'
