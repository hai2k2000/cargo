const fs = require('fs');
const path = require('path');

const API = 'http://127.0.0.1:3200/api';
const userId = process.env.X_USER_ID || process.env.DEFAULT_USER_ID || '16fb9612-4c67-4662-9ad4-e5295bc09650';
const base = '/root/.openclaw/workspace/cargo/tmp/cargokhach-preview';
const clients = JSON.parse(fs.readFileSync(path.join(base, 'clients.normalized.json'), 'utf8'));

const getJson = async (url) => {
  const res = await fetch(url, { headers: { 'x-user-id': userId } });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload?.error?.message || payload?.error || `HTTP ${res.status}`);
  return payload;
};
const patchJson = async (url, body) => {
  const res = await fetch(url, { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-user-id': userId }, body: JSON.stringify(body) });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload?.error?.message || payload?.error || `HTTP ${res.status}`);
  return payload;
};

(async () => {
  const existing = await getJson(`${API}/clients?pageSize=500`);
  const clientMap = new Map((existing.data || []).map((c) => [String(c.name || '').trim().toLowerCase(), c]));
  const report = { updated: 0, skipped: 0, errors: [] };

  for (const src of clients) {
    const current = clientMap.get(String(src.name || '').trim().toLowerCase());
    if (!current) { report.skipped++; continue; }
    const mergedNotes = [current.notes || '', src.notes || '', src.meta?.preApproved ? `Pre-approved: ${src.meta.preApproved}` : '', src.meta?.subAccount ? `Sub-account: ${src.meta.subAccount}` : '']
      .filter(Boolean)
      .join(' | ')
      .slice(0, 4000);
    const payload = {
      country: src.country || current.country || undefined,
      contactName: src.contactName || current.contactName || undefined,
      contactEmail: current.contactEmail || undefined,
      contactPhone: current.contactPhone || undefined,
      status: current.status || src.status || 'ACTIVE',
      notes: mergedNotes || undefined,
    };
    try {
      await patchJson(`${API}/clients/${current.id}`, payload);
      report.updated++;
    } catch (err) {
      report.errors.push({ name: src.name, error: err.message });
    }
  }

  fs.writeFileSync(path.join(base, 'enrich-clients.report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
})();
