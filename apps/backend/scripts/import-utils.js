const fs = require('fs');
const path = require('path');

function cleanCell(value) {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!s || s === '-' || s === '—') return null;
  return s;
}

function normalizeText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function parseDecimal(value) {
  const raw = cleanCell(value);
  if (!raw) return null;
  const normalized = raw.replace(/,/g, '').trim();
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function yesNoBoolean(value) {
  const v = normalizeText(value);
  if (v === 'yes') return true;
  if (v === 'no') return false;
  return null;
}

function parseClientStatus(value) {
  const v = normalizeText(value);
  if (v === 'inactive') return 'INACTIVE';
  return 'ACTIVE';
}

function parseClientEntityStatus(value) {
  return parseClientStatus(value) === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE';
}

function parsePreApproved(value) {
  const v = normalizeText(value);
  if (v === 'yes') return 'YES';
  if (v === 'no') return 'NO';
  if (v === 'some') return 'SOME';
  return 'UNKNOWN';
}

function splitMultiValue(value) {
  const raw = String(value || '')
    .replace(/\r/g, '\n')
    .replace(/\n+/g, ',')
    .split(',')
    .map((v) => v.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const key = normalizeText(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function buildPlaceholderEmail(name) {
  const slug = normalizeText(name).replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');
  return `${slug || 'user'}@placeholder.local`;
}

function ensureOutputDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeJsonReport(dirPath, fileName, payload) {
  ensureOutputDir(dirPath);
  const fullPath = path.join(dirPath, fileName);
  fs.writeFileSync(fullPath, JSON.stringify(payload, null, 2));
  return fullPath;
}

function chunk(array, size) {
  const out = [];
  for (let i = 0; i < array.length; i += size) {
    out.push(array.slice(i, i + size));
  }
  return out;
}

module.exports = {
  cleanCell,
  normalizeText,
  parseDecimal,
  yesNoBoolean,
  parseClientStatus,
  parseClientEntityStatus,
  parsePreApproved,
  splitMultiValue,
  buildPlaceholderEmail,
  ensureOutputDir,
  writeJsonReport,
  chunk
};
