const crypto = require('crypto');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const ORG_CODE = process.env.ORG_CODE || '';
const CUSTOMER_NAME = process.env.CUSTOMER_NAME || 'Amazone';

function normalizeText(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

async function main() {
  const org = ORG_CODE
    ? await prisma.organization.findFirst({ where: { code: ORG_CODE } })
    : await prisma.organization.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!org) throw new Error(`Organization not found${ORG_CODE ? ` for code=${ORG_CODE}` : ''}`);

  const normalizedTarget = normalizeText(CUSTOMER_NAME);
  const customer = await prisma.client.findFirst({
    where: {
      organizationId: org.id,
      OR: [
        { name: CUSTOMER_NAME },
        { normalizedName: normalizedTarget },
        { normalizedName: { contains: normalizedTarget } },
        { name: { contains: CUSTOMER_NAME, mode: 'insensitive' } },
      ],
    },
    orderBy: { createdAt: 'asc' },
  });

  if (!customer) throw new Error(`Client not found for customer=${CUSTOMER_NAME} in org=${org.code || org.id}`);

  const definitions = [
    {
      fieldKey: 'ain',
      label: 'Ain',
      dataType: 'text',
      isRequired: false,
      orderIndex: 10,
      aliasesJson: ['AIN', 'Ain'],
      placeholder: 'AIN-001',
      helpText: 'Amazon/Amazone internal Ain code',
    },
    {
      fieldKey: 'node_location',
      label: 'Node vị trí',
      dataType: 'text',
      isRequired: false,
      orderIndex: 20,
      aliasesJson: ['Node vị trí', 'Node vi tri', 'Node location', 'Node'],
      placeholder: 'HCM-01',
      helpText: 'Node or location code used by customer operations',
    },
  ];

  for (const definition of definitions) {
    await prisma.customerFieldDefinition.upsert({
      where: {
        customerId_fieldKey: {
          customerId: customer.id,
          fieldKey: definition.fieldKey,
        },
      },
      update: {
        organizationId: org.id,
        label: definition.label,
        dataType: definition.dataType,
        isRequired: definition.isRequired,
        isActive: true,
        orderIndex: definition.orderIndex,
        aliasesJson: definition.aliasesJson,
        placeholder: definition.placeholder,
        helpText: definition.helpText,
      },
      create: {
        id: crypto.randomUUID(),
        organizationId: org.id,
        customerId: customer.id,
        fieldKey: definition.fieldKey,
        label: definition.label,
        dataType: definition.dataType,
        isRequired: definition.isRequired,
        isActive: true,
        orderIndex: definition.orderIndex,
        aliasesJson: definition.aliasesJson,
        placeholder: definition.placeholder,
        helpText: definition.helpText,
      },
    });
  }

  console.log(JSON.stringify({ ok: true, organizationId: org.id, customerId: customer.id, customerName: customer.name, seeded: definitions.map((item) => item.fieldKey) }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
