const fs = require('fs');
const path = require('path');

const base = '/root/.openclaw/workspace/cargo/tmp/cargokhach-preview';
const clients = JSON.parse(fs.readFileSync(path.join(base, 'clients.preview.json'), 'utf8'));
const partners = JSON.parse(fs.readFileSync(path.join(base, 'partners.preview.json'), 'utf8'));
const locations = JSON.parse(fs.readFileSync(path.join(base, 'locations.preview.json'), 'utf8'));

const lower = (v) => String(v || '').trim().toLowerCase();
const compact = (v) => String(v || '').replace(/\s+/g, ' ').trim();
const keyify = (v) => lower(v).replace(/[^a-z0-9]+/g, ' ').trim();

const clientMap = new Map(clients.map((c) => [keyify(c.name), c]));
const unresolvedClientNames = new Set();
const partnerNameCount = new Map();
const locationNameCount = new Map();

for (const p of partners) partnerNameCount.set(keyify(p.name), (partnerNameCount.get(keyify(p.name)) || 0) + 1);
for (const l of locations) locationNameCount.set(keyify(l.name), (locationNameCount.get(keyify(l.name)) || 0) + 1);

const normalizedClients = clients.map((c) => ({
  code: c.code,
  name: compact(c.name),
  country: compact(c.country),
  contactName: compact(c.accountManager),
  contactEmail: '',
  contactPhone: '',
  status: c.status || 'ACTIVE',
  notes: c.remarks || '',
  meta: {
    preApproved: c.preApproved || null,
    subAccount: c.subAccount || '',
    source: 'Accounts_Asia_Clients',
  },
}));

const normalizedPartners = partners.map((p) => {
  const client = clientMap.get(keyify(p.mainAccount));
  if (!client) unresolvedClientNames.add(compact(p.mainAccount));
  return {
    code: p.code,
    clientName: client?.name || compact(p.mainAccount),
    clientCode: client?.code || null,
    companyName: compact(p.name),
    partnerType: p.partnerType,
    contactPerson: compact(p.contactPerson),
    phone: compact(p.phone),
    email: compact((p.email || '').replace(/^.*?-\s*/, '')),
    additionalEmails: compact(p.additionalEmails),
    wechat: p.wechat || '',
    country: compact(p.country),
    city: '',
    address: '',
    notes: [p.subAccount ? `Sub-account: ${p.subAccount}` : '', p.locationsRaw ? `Locations ref: ${p.locationsRaw}` : ''].filter(Boolean).join(' | '),
    status: 'ACTIVE',
    source: 'Contacts_Asia_Supplier_FF',
    matched: !!client,
    suspiciousDuplicate: (partnerNameCount.get(keyify(p.name)) || 0) > 1,
  };
});

const normalizedLocations = locations.map((l) => {
  const client = clientMap.get(keyify(l.mainAccount));
  if (!client) unresolvedClientNames.add(compact(l.mainAccount));
  return {
    code: compact(l.code),
    clientName: client?.name || compact(l.mainAccount),
    clientCode: client?.code || null,
    locationName: compact(l.name),
    locationType: (() => {
      const t = lower(l.locationType || 'FACTORY');
      if (t === 'cfs') return 'CFS';
      if (t === 'factory warehouse' || t === 'factory_warehouse' || t === 'warehouse') return 'FACTORY_WAREHOUSE';
      return 'FACTORY';
    })(),
    partnerHint: compact(l.contacts),
    personInCharge: compact(l.contactPerson),
    phone: compact(l.phone),
    email: compact(l.email),
    additionalEmails: compact(l.additionalEmails),
    wechat: l.wechat || '',
    country: compact(l.country),
    city: compact(l.city),
    address: l.address || '',
    addressLocal: l.addressLocal || '',
    notes: l.subAccount ? `Sub-account: ${l.subAccount}` : '',
    status: 'ACTIVE',
    source: 'Locations_Asia_Factory_CFS',
    matched: !!client,
    suspiciousDuplicate: (locationNameCount.get(keyify(l.name)) || 0) > 1,
  };
});

const unmatchedClients = Array.from(unresolvedClientNames).filter(Boolean).sort();
const duplicatePartners = normalizedPartners.filter((p) => p.suspiciousDuplicate).map((p) => p.companyName);
const duplicateLocations = normalizedLocations.filter((l) => l.suspiciousDuplicate).map((l) => l.locationName);

const importPlan = {
  phase1: 'Import normalized clients first',
  phase2: 'Import partners with client matching by normalized client name/code',
  phase3: 'Import locations with client matching, then optional partner linking by partnerHint/name',
  cautions: [
    'Do not trust suppliersRaw split from Accounts file as authoritative supplier list.',
    'Review unmatched client names before partner/location import.',
    'Review duplicate partner/location names before linking.'
  ]
};

fs.writeFileSync(path.join(base, 'clients.normalized.json'), JSON.stringify(normalizedClients, null, 2));
fs.writeFileSync(path.join(base, 'partners.normalized.json'), JSON.stringify(normalizedPartners, null, 2));
fs.writeFileSync(path.join(base, 'locations.normalized.json'), JSON.stringify(normalizedLocations, null, 2));
fs.writeFileSync(path.join(base, 'unmatched-client-names.json'), JSON.stringify(unmatchedClients, null, 2));
fs.writeFileSync(path.join(base, 'duplicate-partner-names.json'), JSON.stringify(Array.from(new Set(duplicatePartners)).sort(), null, 2));
fs.writeFileSync(path.join(base, 'duplicate-location-names.json'), JSON.stringify(Array.from(new Set(duplicateLocations)).sort(), null, 2));
fs.writeFileSync(path.join(base, 'import-plan.json'), JSON.stringify(importPlan, null, 2));

console.log(JSON.stringify({
  normalizedClients: normalizedClients.length,
  normalizedPartners: normalizedPartners.length,
  normalizedLocations: normalizedLocations.length,
  unmatchedClientNames: unmatchedClients.length,
  duplicatePartnerNames: Array.from(new Set(duplicatePartners)).length,
  duplicateLocationNames: Array.from(new Set(duplicateLocations)).length,
}, null, 2));
