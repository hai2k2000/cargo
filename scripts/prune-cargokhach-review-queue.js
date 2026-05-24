const fs = require('fs');
const path = require('path');

const base = '/root/.openclaw/workspace/cargo/tmp/cargokhach-preview';
const partners = JSON.parse(fs.readFileSync(path.join(base, 'review-queue.partners.json'), 'utf8'));
const locations = JSON.parse(fs.readFileSync(path.join(base, 'review-queue.locations.json'), 'utf8'));

const lower = (v) => String(v || '').trim().toLowerCase();
const isGarbage = (row) => {
  const values = Object.values(row).map(lower);
  if (values.includes('name') || values.includes('main - account') || values.includes('country') || values.includes('contact person')) return true;
  if ((row.companyName && ['name'].includes(lower(row.companyName))) || (row.locationName && ['name'].includes(lower(row.locationName)))) return true;
  return false;
};

const prunedPartners = partners.filter((row) => !isGarbage(row));
const prunedLocations = locations.filter((row) => !isGarbage(row));
const removed = {
  partners: partners.length - prunedPartners.length,
  locations: locations.length - prunedLocations.length,
};

fs.writeFileSync(path.join(base, 'review-queue.partners.pruned.json'), JSON.stringify(prunedPartners, null, 2));
fs.writeFileSync(path.join(base, 'review-queue.locations.pruned.json'), JSON.stringify(prunedLocations, null, 2));
fs.writeFileSync(path.join(base, 'review-queue.pruned.summary.json'), JSON.stringify({
  totals: { partners: prunedPartners.length, locations: prunedLocations.length },
  removed,
}, null, 2));
console.log(JSON.stringify({ totals: { partners: prunedPartners.length, locations: prunedLocations.length }, removed }, null, 2));
