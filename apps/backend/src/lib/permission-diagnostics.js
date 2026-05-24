const counters = new Map();
const failureCounters = new Map();
const startedAt = new Date().toISOString();
let lastClearedAt = null;

function keyOf({ method, pathname, authMode, requiredPermission }) {
  return JSON.stringify({
    method: method || 'UNKNOWN',
    pathname: pathname || 'UNKNOWN',
    authMode: authMode || 'none',
    requiredPermission: requiredPermission || null,
  });
}

function recordPermissionDiagnostic({ method, pathname, authMode, requiredPermission, statusCode }) {
  const key = keyOf({ method, pathname, authMode, requiredPermission });
  const existing = counters.get(key) || {
    method: method || 'UNKNOWN',
    pathname: pathname || 'UNKNOWN',
    authMode: authMode || 'none',
    requiredPermission: requiredPermission || null,
    hits: 0,
    denied: 0,
    lastStatusCode: null,
    lastSeenAt: null,
  };
  existing.hits += 1;
  if (Number(statusCode) === 403) existing.denied += 1;
  existing.lastStatusCode = statusCode || null;
  existing.lastSeenAt = new Date().toISOString();
  counters.set(key, existing);
}

function recordPermissionFailure({ outcome, method, pathname, userId, organizationId, permission, requestId }) {
  const key = JSON.stringify({ outcome: outcome || 'unknown', method: method || 'UNKNOWN', pathname: pathname || 'UNKNOWN', userId: userId || null, organizationId: organizationId || null, permission: permission || null });
  const existing = failureCounters.get(key) || {
    outcome: outcome || 'unknown',
    method: method || 'UNKNOWN',
    pathname: pathname || 'UNKNOWN',
    userId: userId || null,
    organizationId: organizationId || null,
    permission: permission || null,
    hits: 0,
    lastRequestId: null,
    lastSeenAt: null,
  };
  existing.hits += 1;
  existing.lastRequestId = requestId || null;
  existing.lastSeenAt = new Date().toISOString();
  failureCounters.set(key, existing);
}

function clearPermissionDiagnostics() {
  counters.clear();
  failureCounters.clear();
  lastClearedAt = new Date().toISOString();
  return { ok: true, clearedAt: lastClearedAt };
}

function filterRowsByMinutes(rows, minutes) {
  const windowMinutes = Number(minutes);
  if (!Number.isFinite(windowMinutes) || windowMinutes <= 0) return rows;
  const cutoff = Date.now() - (windowMinutes * 60 * 1000);
  return rows.filter((row) => {
    const seenAt = row?.lastSeenAt ? Date.parse(row.lastSeenAt) : NaN;
    return Number.isFinite(seenAt) && seenAt >= cutoff;
  });
}

function listPermissionDiagnostics(options = {}) {
  const rows = filterRowsByMinutes(Array.from(counters.values()), options.minutes);
  const summary = rows.reduce((acc, row) => {
    acc.totalHits += row.hits;
    acc.denied += row.denied;
    if (row.authMode === 'default-user') acc.defaultUserHits += row.hits;
    if (row.authMode === 'fallback-no-user') acc.fallbackNoUserHits += row.hits;
    if (row.authMode === 'strict') acc.strictHits += row.hits;
    return acc;
  }, { totalHits: 0, denied: 0, defaultUserHits: 0, fallbackNoUserHits: 0, strictHits: 0 });
  const hottest = rows.sort((a, b) => b.hits - a.hits || String(a.pathname).localeCompare(String(b.pathname))).slice(0, 100);
  const byPath = Object.values(rows.reduce((acc, row) => {
    const key = `${row.method} ${row.pathname}`;
    if (!acc[key]) acc[key] = { method: row.method, pathname: row.pathname, hits: 0, denied: 0, strictHits: 0, defaultUserHits: 0, fallbackNoUserHits: 0, permissions: new Set(), lastSeenAt: null };
    acc[key].hits += row.hits;
    acc[key].denied += row.denied;
    if (row.authMode === 'strict') acc[key].strictHits += row.hits;
    if (row.authMode === 'default-user') acc[key].defaultUserHits += row.hits;
    if (row.authMode === 'fallback-no-user') acc[key].fallbackNoUserHits += row.hits;
    if (row.requiredPermission) acc[key].permissions.add(row.requiredPermission);
    if (!acc[key].lastSeenAt || (row.lastSeenAt && row.lastSeenAt > acc[key].lastSeenAt)) acc[key].lastSeenAt = row.lastSeenAt;
    return acc;
  }, {})).map((row) => ({ ...row, permissions: Array.from(row.permissions) })).sort((a, b) => b.defaultUserHits - a.defaultUserHits || b.fallbackNoUserHits - a.fallbackNoUserHits || b.hits - a.hits);
  const protectedByPath = byPath
    .filter((row) => row.strictHits > 0 || row.defaultUserHits > 0 || row.fallbackNoUserHits > 0)
    .sort((a, b) => b.strictHits - a.strictHits || b.hits - a.hits || String(a.pathname).localeCompare(String(b.pathname)));
  const fallbackByPath = byPath
    .filter((row) => row.defaultUserHits > 0 || row.fallbackNoUserHits > 0)
    .sort((a, b) => (b.defaultUserHits + b.fallbackNoUserHits) - (a.defaultUserHits + a.fallbackNoUserHits) || b.hits - a.hits);
  const failureRows = filterRowsByMinutes(Array.from(failureCounters.values()), options.minutes);
  const failures = {
    total: failureRows.reduce((sum, row) => sum + row.hits, 0),
    missingUserStrict: failureRows.filter((row) => row.outcome === 'missing-user-strict').reduce((sum, row) => sum + row.hits, 0),
    denied: failureRows.filter((row) => row.outcome === 'denied').reduce((sum, row) => sum + row.hits, 0),
    hottest: failureRows.sort((a, b) => b.hits - a.hits || String(a.pathname).localeCompare(String(b.pathname))).slice(0, 100),
    byPath: Object.values(failureRows.reduce((acc, row) => {
      const key = `${row.method} ${row.pathname}`;
      if (!acc[key]) acc[key] = { method: row.method, pathname: row.pathname, hits: 0, missingUserStrict: 0, denied: 0, permissions: new Set(), users: new Set(), lastSeenAt: null };
      acc[key].hits += row.hits;
      if (row.outcome === 'missing-user-strict') acc[key].missingUserStrict += row.hits;
      if (row.outcome === 'denied') acc[key].denied += row.hits;
      if (row.permission) acc[key].permissions.add(row.permission);
      if (row.userId) acc[key].users.add(row.userId);
      if (!acc[key].lastSeenAt || (row.lastSeenAt && row.lastSeenAt > acc[key].lastSeenAt)) acc[key].lastSeenAt = row.lastSeenAt;
      return acc;
    }, {})).map((row) => ({ ...row, permissions: Array.from(row.permissions), users: Array.from(row.users) })).sort((a, b) => b.hits - a.hits),
  };
  return {
    summary,
    hottest,
    byPath,
    traffic: {
      protectedByPath: protectedByPath.slice(0, 100),
      fallbackByPath: fallbackByPath.slice(0, 100),
    },
    failures,
    lifecycle: { startedAt, lastClearedAt },
    filters: {
      minutes: Number.isFinite(Number(options.minutes)) && Number(options.minutes) > 0 ? Number(options.minutes) : null,
    },
  };
}

module.exports = {
  recordPermissionDiagnostic,
  recordPermissionFailure,
  listPermissionDiagnostics,
  clearPermissionDiagnostics,
};
