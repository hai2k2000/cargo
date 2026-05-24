const fs = require('fs');
const path = require('path');

const API = 'http://127.0.0.1:3200/api';
const base = '/root/.openclaw/workspace/cargo/tmp/cargokhach-preview';
const userId = process.env.X_USER_ID || process.env.DEFAULT_USER_ID || '16fb9612-4c67-4662-9ad4-e5295bc09650';
const minConfidence = Number(process.env.MIN_CONFIDENCE || 0.9);

const partners = JSON.parse(fs.readFileSync(path.join(base, 'review-patterns.partners.suggestable.json'), 'utf8')).filter((x) => Number(x.confidence || 0) >= minConfidence);
const locations = JSON.parse(fs.readFileSync(path.join(base, 'review-patterns.locations.suggestable.json'), 'utf8')).filter((x) => Number(x.confidence || 0) >= minConfidence);

const getJson = async (url) => {
  const res = await fetch(url, { headers: { 'x-user-id': userId } });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload?.error?.message || payload?.error || `HTTP ${res.status}`);
  return payload;
};
const postJson = async (url, body) => {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-user-id': userId }, body: JSON.stringify(body) });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload?.error?.message || payload?.error || `HTTP ${res.status}`);
  return payload;
};

(async () => {
  const clients = await getJson(`${API}/clients?pageSize=500`);
  const clientMap = new Map((clients.data || []).map((c) => [String(c.name || '').trim().toLowerCase(), c.id]));
  const report = { minConfidence, partners: { create: 0, errors: [] }, locations: { create: 0, errors: [] } };

  for (const p of partners) {
    const clientId = clientMap.get(String(p.suggestedClientName || '').trim().toLowerCase());
    if (!clientId) { report.partners.errors.push({ companyName: p.companyName, error: 'Suggested client not found' }); continue; }
    try {
      await postJson(`${API}/client-partners`, {
        clientId,
        partnerType: p.partnerType || 'SUPPLIER',
        companyName: p.companyName,
        contactPerson: p.contactPerson || undefined,
        country: p.country || undefined,
        status: 'ACTIVE',
        notes: `Auto-linked from review queue with confidence ${p.confidence}`,
      });
      report.partners.create++;
    } catch (err) {
      report.partners.errors.push({ companyName: p.companyName, suggestedClientName: p.suggestedClientName, error: err.message });
    }
  }

  for (const l of locations) {
    const clientId = clientMap.get(String(l.suggestedClientName || '').trim().toLowerCase());
    if (!clientId) { report.locations.errors.push({ locationName: l.locationName, error: 'Suggested client not found' }); continue; }
    try {
      await postJson(`${API}/client-locations`, {
        clientId,
        locationType: l.locationType || 'FACTORY',
        locationName: l.locationName,
        country: l.country || undefined,
        city: l.city || undefined,
        status: 'ACTIVE',
        notes: `Auto-linked from review queue with confidence ${l.confidence}${l.partnerHint ? ` | Partner hint: ${l.partnerHint}` : ''}`,
      });
      report.locations.create++;
    } catch (err) {
      report.locations.errors.push({ locationName: l.locationName, suggestedClientName: l.suggestedClientName, error: err.message });
    }
  }

  fs.writeFileSync(path.join(base, 'import-report.suggested-high-confidence.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
})();
