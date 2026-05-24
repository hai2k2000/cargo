const fs = require('fs');
const path = require('path');

const API = 'http://127.0.0.1:3200/api';
const base = '/root/.openclaw/workspace/cargo/tmp/cargokhach-preview';
const dryRun = !process.argv.includes('--apply');
const userId = process.env.X_USER_ID || process.env.DEFAULT_USER_ID || '16fb9612-4c67-4662-9ad4-e5295bc09650';

const clients = JSON.parse(fs.readFileSync(path.join(base, 'clients.normalized.json'), 'utf8'));
const partners = JSON.parse(fs.readFileSync(path.join(base, 'partners.normalized.json'), 'utf8'));
const locations = JSON.parse(fs.readFileSync(path.join(base, 'locations.normalized.json'), 'utf8'));

const postJson = async (url, body) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-user-id': userId },
    body: JSON.stringify(body),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload?.error?.message || payload?.error || `HTTP ${res.status}`);
  return payload;
};
const getJson = async (url) => {
  const res = await fetch(url, { headers: { 'x-user-id': userId } });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload?.error?.message || payload?.error || `HTTP ${res.status}`);
  return payload;
};

(async () => {
  const report = { dryRun, clients: { create: 0, skip: 0, errors: [] }, partners: { create: 0, skip: 0, review: 0, errors: [] }, locations: { create: 0, skip: 0, review: 0, errors: [] } };
  const existingClients = await getJson(`${API}/clients?pageSize=500`);
  const clientByName = new Map((existingClients.data || []).map((c) => [String(c.name || '').trim().toLowerCase(), c]));
  const resolvedClientIds = new Map();

  for (const client of clients) {
    const key = String(client.name || '').trim().toLowerCase();
    if (clientByName.has(key)) {
      resolvedClientIds.set(client.name, clientByName.get(key).id);
      report.clients.skip++;
      continue;
    }
    if (dryRun) {
      report.clients.create++;
      continue;
    }
    try {
      const created = await postJson(`${API}/clients`, {
        code: client.code,
        name: client.name,
        country: client.country || undefined,
        contactName: client.contactName || undefined,
        contactEmail: client.contactEmail || undefined,
        contactPhone: client.contactPhone || undefined,
        status: client.status || 'ACTIVE',
      });
      const id = created?.data?.id;
      if (id) resolvedClientIds.set(client.name, id);
      report.clients.create++;
    } catch (err) {
      report.clients.errors.push({ name: client.name, error: err.message });
    }
  }

  if (dryRun) {
    for (const c of clients) {
      const existing = clientByName.get(String(c.name || '').trim().toLowerCase());
      if (existing) resolvedClientIds.set(c.name, existing.id);
    }
  }

  for (const partner of partners) {
    const clientId = resolvedClientIds.get(partner.clientName);
    if (!clientId || !partner.matched) {
      report.partners.review++;
      continue;
    }
    if (dryRun) {
      report.partners.create++;
      continue;
    }
    try {
      await postJson(`${API}/client-partners`, {
        clientId,
        partnerType: partner.partnerType || 'SUPPLIER',
        companyName: partner.companyName,
        contactPerson: partner.contactPerson || undefined,
        phone: partner.phone || undefined,
        email: partner.email || undefined,
        address: partner.address || undefined,
        country: partner.country || undefined,
        city: partner.city || undefined,
        notes: [partner.notes, partner.additionalEmails ? `Additional emails: ${partner.additionalEmails}` : '', partner.wechat ? `WeChat: ${partner.wechat}` : ''].filter(Boolean).join(' | ') || undefined,
        status: partner.status || 'ACTIVE',
      });
      report.partners.create++;
    } catch (err) {
      report.partners.errors.push({ companyName: partner.companyName, clientName: partner.clientName, error: err.message });
    }
  }

  for (const location of locations) {
    const clientId = resolvedClientIds.get(location.clientName);
    if (!clientId || !location.matched) {
      report.locations.review++;
      continue;
    }
    if (dryRun) {
      report.locations.create++;
      continue;
    }
    try {
      await postJson(`${API}/client-locations`, {
        clientId,
        locationType: location.locationType || 'FACTORY',
        locationName: location.locationName,
        personInCharge: location.personInCharge || undefined,
        phone: location.phone || undefined,
        email: location.email || undefined,
        address: location.address || undefined,
        country: location.country || undefined,
        city: location.city || undefined,
        notes: [location.notes, location.partnerHint ? `Partner hint: ${location.partnerHint}` : '', location.addressLocal ? `Local address: ${location.addressLocal}` : '', location.additionalEmails ? `Additional emails: ${location.additionalEmails}` : '', location.wechat ? `WeChat: ${location.wechat}` : ''].filter(Boolean).join(' | ') || undefined,
        status: location.status || 'ACTIVE',
      });
      report.locations.create++;
    } catch (err) {
      report.locations.errors.push({ locationName: location.locationName, clientName: location.clientName, error: err.message });
    }
  }

  fs.writeFileSync(path.join(base, dryRun ? 'import-report.dry-run.json' : 'import-report.apply.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
})();
