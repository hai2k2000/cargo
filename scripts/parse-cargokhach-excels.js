const fs = require('fs');
const path = require('path');
const XLSX = require('/root/.openclaw/workspace/cargo/node_modules/xlsx');

const inputDir = '/root/cargokhach';
const outDir = '/root/.openclaw/workspace/cargo/tmp/cargokhach-preview';
fs.mkdirSync(outDir, { recursive: true });

const clean = (v) => String(v ?? '').replace(/\r/g, '').replace(/\u00a0/g, ' ').trim();
const compact = (v) => clean(v).replace(/\s+/g, ' ');
const lower = (v) => compact(v).toLowerCase();
const splitMulti = (v) => clean(v).split(/,\s*/).map(compact).filter(Boolean);
const normalizeStatus = (v) => {
  const x = lower(v);
  if (!x) return 'ACTIVE';
  if (x.includes('inactive')) return 'INACTIVE';
  return 'ACTIVE';
};
const normalizePreApproved = (v) => {
  const x = lower(v);
  if (!x) return null;
  if (['yes', 'y', 'some'].includes(x)) return 'YES';
  if (['no', 'n'].includes(x)) return 'NO';
  return compact(v);
};
const readRows = (file) => {
  const wb = XLSX.readFile(file);
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws, { header: 1, blankrows: false, defval: '' });
};
const findHeaderIndex = (rows, firstCellName) => rows.findIndex((r) => lower(r[0]) === lower(firstCellName));

const accountsRows = readRows(path.join(inputDir, 'Accounts_Asia_Clients_1775982925.xlsx'));
const accountsHeaderIdx = findHeaderIndex(accountsRows, 'Name');
const clients = accountsRows.slice(accountsHeaderIdx + 1)
  .map((r) => ({
    name: compact(r[0]),
    subelementos: compact(r[1]),
    subAccount: compact(r[2]),
    accountManager: compact(r[3]),
    country: compact(r[4]),
    suppliersRaw: compact(r[5]),
    status: normalizeStatus(r[6]),
    preApproved: normalizePreApproved(r[7]),
    remarks: clean(r[8]),
  }))
  .filter((r) => r.name && !['accounts active'].includes(lower(r.name)))
  .map((r, idx) => ({
    ...r,
    code: `CKC-${String(idx + 1).padStart(3, '0')}`,
    supplierNames: splitMulti(r.suppliersRaw),
  }));

const clientNameSet = new Set(clients.map((c) => lower(c.name)));

const contactsRows = readRows(path.join(inputDir, 'Contacts_Asia_Supplier_FF_1775982949.xlsx'));
const contactsHeaderIdx = findHeaderIndex(contactsRows, 'Name');
const partners = contactsRows.slice(contactsHeaderIdx + 1)
  .map((r) => ({
    name: compact(r[0]),
    type: compact(r[2]),
    mainAccount: compact(r[3]),
    subAccount: compact(r[4]),
    phone: compact(r[5]),
    contactPerson: clean(r[6]),
    email: compact(r[7]),
    additionalEmails: clean(r[8]),
    wechat: clean(r[9]),
    country: compact(r[10]),
    locationsRaw: clean(r[11]),
  }))
  .filter((r) => r.name && !['freight forwarder', 'supplier'].includes(lower(r.name)))
  .map((r, idx) => ({
    ...r,
    partnerType: lower(r.type) === 'ff' ? 'FREIGHT_FORWARDER' : 'SUPPLIER',
    clientMatch: clientNameSet.has(lower(r.mainAccount)) ? r.mainAccount : null,
    locations: splitMulti(r.locationsRaw),
    code: `CKP-${String(idx + 1).padStart(4, '0')}`,
  }));

const locationsRows = readRows(path.join(inputDir, 'Locations_Asia_Factory_CFS_1775982969.xlsx'));
const locationsHeaderIdx = findHeaderIndex(locationsRows, 'Name');
const locations = locationsRows.slice(locationsHeaderIdx + 1)
  .map((r) => ({
    name: compact(r[0]),
    type: compact(r[2]),
    contacts: clean(r[3]),
    mainAccount: compact(r[4]),
    subAccount: compact(r[5]),
    contactPerson: clean(r[6]),
    phone: compact(r[7]),
    email: compact(r[8]),
    additionalEmails: clean(r[9]),
    wechat: clean(r[10]),
    country: compact(r[11]),
    city: compact(r[12]),
    address: clean(r[13]),
    addressLocal: clean(r[14]),
    factoryCode: compact(r[15]),
  }))
  .filter((r) => r.name && !['cfs', 'factory'].includes(lower(r.name)))
  .map((r, idx) => ({
    ...r,
    locationType: lower(r.type) === 'cfs' ? 'CFS' : lower(r.type) === 'factory' ? 'FACTORY' : compact(r.type || 'FACTORY'),
    clientMatch: clientNameSet.has(lower(r.mainAccount)) ? r.mainAccount : null,
    code: r.factoryCode || `CKL-${String(idx + 1).padStart(4, '0')}`,
  }));

const summary = {
  clients: { total: clients.length },
  partners: {
    total: partners.length,
    matchedClient: partners.filter((r) => r.clientMatch).length,
    unmatchedClient: partners.filter((r) => !r.clientMatch).length,
  },
  locations: {
    total: locations.length,
    matchedClient: locations.filter((r) => r.clientMatch).length,
    unmatchedClient: locations.filter((r) => !r.clientMatch).length,
  },
};

fs.writeFileSync(path.join(outDir, 'clients.preview.json'), JSON.stringify(clients, null, 2));
fs.writeFileSync(path.join(outDir, 'partners.preview.json'), JSON.stringify(partners, null, 2));
fs.writeFileSync(path.join(outDir, 'locations.preview.json'), JSON.stringify(locations, null, 2));
fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
