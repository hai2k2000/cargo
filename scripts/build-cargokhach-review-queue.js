const fs = require('fs');
const path = require('path');

const base = '/root/.openclaw/workspace/cargo/tmp/cargokhach-preview';
const partners = JSON.parse(fs.readFileSync(path.join(base, 'partners.normalized.json'), 'utf8'));
const locations = JSON.parse(fs.readFileSync(path.join(base, 'locations.normalized.json'), 'utf8'));
const unmatched = new Set(JSON.parse(fs.readFileSync(path.join(base, 'unmatched-client-names.json'), 'utf8')));

const partnerQueue = partners
  .filter((p) => !p.matched)
  .map((p) => ({
    type: 'partner',
    companyName: p.companyName,
    clientName: p.clientName,
    reason: unmatched.has(p.clientName) ? 'unmatched-client-name' : 'manual-review',
    partnerType: p.partnerType,
    country: p.country,
    contactPerson: p.contactPerson,
    source: p.source,
  }));

const locationQueue = locations
  .filter((l) => !l.matched)
  .map((l) => ({
    type: 'location',
    locationName: l.locationName,
    clientName: l.clientName,
    reason: unmatched.has(l.clientName) ? 'unmatched-client-name' : 'manual-review',
    locationType: l.locationType,
    country: l.country,
    city: l.city,
    partnerHint: l.partnerHint,
    source: l.source,
  }));

const byReason = {
  partners: partnerQueue.reduce((acc, row) => { acc[row.reason] = (acc[row.reason] || 0) + 1; return acc; }, {}),
  locations: locationQueue.reduce((acc, row) => { acc[row.reason] = (acc[row.reason] || 0) + 1; return acc; }, {}),
};

fs.writeFileSync(path.join(base, 'review-queue.partners.json'), JSON.stringify(partnerQueue, null, 2));
fs.writeFileSync(path.join(base, 'review-queue.locations.json'), JSON.stringify(locationQueue, null, 2));
fs.writeFileSync(path.join(base, 'review-queue.summary.json'), JSON.stringify({ totals: { partners: partnerQueue.length, locations: locationQueue.length }, byReason }, null, 2));
console.log(JSON.stringify({ totals: { partners: partnerQueue.length, locations: locationQueue.length }, byReason }, null, 2));
