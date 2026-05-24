const fs = require('fs');
const path = require('path');

const base = '/root/.openclaw/workspace/cargo/tmp/cargokhach-preview';
const partners = JSON.parse(fs.readFileSync(path.join(base, 'review-queue.partners.pruned.json'), 'utf8'));
const locations = JSON.parse(fs.readFileSync(path.join(base, 'review-queue.locations.pruned.json'), 'utf8'));
const importedPartners = JSON.parse(fs.readFileSync(path.join(base, 'partners.normalized.json'), 'utf8')).filter((x) => x.matched);
const importedLocations = JSON.parse(fs.readFileSync(path.join(base, 'locations.normalized.json'), 'utf8')).filter((x) => x.matched);

const lower = (v) => String(v || '').trim().toLowerCase();
const tokenize = (v) => lower(v).replace(/[^a-z0-9]+/g, ' ').split(/\s+/).filter(Boolean);
const scoreOverlap = (a, b) => {
  const A = new Set(tokenize(a));
  const B = new Set(tokenize(b));
  if (!A.size || !B.size) return 0;
  let hit = 0;
  for (const x of A) if (B.has(x)) hit++;
  return hit / Math.max(3, Math.min(A.size, B.size));
};

const suggestClientForPartner = (row) => {
  const candidates = importedPartners
    .map((p) => ({ clientName: p.clientName, score: Math.max(scoreOverlap(row.companyName, p.companyName), scoreOverlap(row.contactPerson, p.contactPerson)) }))
    .filter((x) => x.score >= 0.55)
    .sort((a, b) => b.score - a.score);
  return candidates[0] || null;
};

const suggestClientForLocation = (row) => {
  const candidates = importedLocations
    .map((l) => ({ clientName: l.clientName, score: Math.max(scoreOverlap(row.locationName, l.locationName), scoreOverlap(row.partnerHint, l.partnerHint), scoreOverlap(row.city, l.city)) }))
    .filter((x) => x.score >= 0.6)
    .sort((a, b) => b.score - a.score);
  return candidates[0] || null;
};

const partnerGroups = { suggestable: [], unclear: [] };
for (const row of partners) {
  const suggestion = suggestClientForPartner(row);
  if (suggestion) partnerGroups.suggestable.push({ ...row, suggestedClientName: suggestion.clientName, confidence: suggestion.score });
  else partnerGroups.unclear.push(row);
}

const locationGroups = { suggestable: [], unclear: [] };
for (const row of locations) {
  const suggestion = suggestClientForLocation(row);
  if (suggestion) locationGroups.suggestable.push({ ...row, suggestedClientName: suggestion.clientName, confidence: suggestion.score });
  else locationGroups.unclear.push(row);
}

const summary = {
  partners: { suggestable: partnerGroups.suggestable.length, unclear: partnerGroups.unclear.length },
  locations: { suggestable: locationGroups.suggestable.length, unclear: locationGroups.unclear.length },
};

fs.writeFileSync(path.join(base, 'review-patterns.partners.suggestable.json'), JSON.stringify(partnerGroups.suggestable, null, 2));
fs.writeFileSync(path.join(base, 'review-patterns.partners.unclear.json'), JSON.stringify(partnerGroups.unclear, null, 2));
fs.writeFileSync(path.join(base, 'review-patterns.locations.suggestable.json'), JSON.stringify(locationGroups.suggestable, null, 2));
fs.writeFileSync(path.join(base, 'review-patterns.locations.unclear.json'), JSON.stringify(locationGroups.unclear, null, 2));
fs.writeFileSync(path.join(base, 'review-patterns.summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
