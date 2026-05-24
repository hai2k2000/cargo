const { esc, formatDateTime } = require('./utils');

function buildSecurityReportBody(report) {
  const data = report?.data || report || {};
  const summary = data.summary || {};
  const traffic = data.traffic || {};
  const failures = data.failures || {};
  const hottest = failures.hottest || [];
  const byPath = failures.byPath || [];
  const protectedByPath = traffic.protectedByPath || [];
  const fallbackByPath = traffic.fallbackByPath || [];
  const lifecycle = data.lifecycle || {};
  const filters = data.filters || {};
  const activeMinutes = Number(filters.minutes) > 0 ? Number(filters.minutes) : null;
  const protectedHits = summary.strictHits ?? 0;
  const failureRate = protectedHits > 0 ? `${(((failures.total ?? 0) / protectedHits) * 100).toFixed(2)}%` : '0.00%';
  const filterLinks = [
    { label: 'All time', href: '/internal/security-report', active: !activeMinutes },
    { label: '15m', href: '/internal/security-report?minutes=15', active: activeMinutes === 15 },
    { label: '1h', href: '/internal/security-report?minutes=60', active: activeMinutes === 60 },
    { label: '24h', href: '/internal/security-report?minutes=1440', active: activeMinutes === 1440 },
  ].map((item) => `<a class="view-chip ${item.active ? 'active' : ''}" href="${esc(item.href)}">${esc(item.label)}</a>`).join('');

  const hotRows = hottest.length
    ? hottest.map((row) => `<tr><td>${esc(row.outcome || '—')}</td><td>${esc(`${row.method || 'GET'} ${row.pathname || ''}`)}</td><td>${esc(row.permission || '—')}</td><td>${esc(row.userId || '—')}</td><td>${esc(row.hits ?? 0)}</td><td>${esc(formatDateTime(row.lastSeenAt))}</td></tr>`).join('')
    : '<tr><td colspan="6" class="muted">No failures recorded.</td></tr>';

  const pathRows = byPath.length
    ? byPath.map((row) => `<tr><td>${esc(`${row.method || 'GET'} ${row.pathname || ''}`)}</td><td>${esc(row.hits ?? 0)}</td><td>${esc(row.missingUserStrict ?? 0)}</td><td>${esc(row.denied ?? 0)}</td><td>${esc((row.permissions || []).join(', ') || '—')}</td><td>${esc((row.users || []).slice(0, 3).join(', ') || '—')}</td><td>${esc(formatDateTime(row.lastSeenAt))}</td></tr>`).join('')
    : '<tr><td colspan="7" class="muted">No failure paths recorded.</td></tr>';

  const protectedRows = protectedByPath.length
    ? protectedByPath.slice(0, 20).map((row) => `<tr><td>${esc(`${row.method || 'GET'} ${row.pathname || ''}`)}</td><td>${esc(row.strictHits ?? 0)}</td><td>${esc(row.hits ?? 0)}</td><td>${esc((row.permissions || []).join(', ') || '—')}</td><td>${esc(formatDateTime(row.lastSeenAt))}</td></tr>`).join('')
    : '<tr><td colspan="5" class="muted">No protected-route traffic recorded.</td></tr>';

  const fallbackRows = fallbackByPath.length
    ? fallbackByPath.slice(0, 20).map((row) => `<tr><td>${esc(`${row.method || 'GET'} ${row.pathname || ''}`)}</td><td>${esc(row.defaultUserHits ?? 0)}</td><td>${esc(row.fallbackNoUserHits ?? 0)}</td><td>${esc(row.hits ?? 0)}</td><td>${esc(formatDateTime(row.lastSeenAt))}</td></tr>`).join('')
    : '<tr><td colspan="5" class="muted">No fallback-path traffic recorded.</td></tr>';

  return `<div class="hero section"><div class="card soft"><div class="label">Internal security</div><h1 class="hero-title">Permission Security Report</h1><div class="sub">Track real permission failures separately from normal protected-route traffic, so rollout noise does not look like breakage.</div><div class="chip-row"><span class="chip">Window: ${esc(activeMinutes ? `${activeMinutes}m` : 'All time')}</span><span class="chip">Total hits: ${esc(summary.totalHits ?? 0)}</span><span class="chip">Protected-route hits: ${esc(protectedHits)}</span><span class="chip">Failure rate: ${esc(failureRate)}</span><span class="chip">Missing-user-strict: ${esc(failures.missingUserStrict ?? 0)}</span></div></div><div class="card soft"><div class="section-title"><h2>Quick links</h2><span class="sub">Security rollout tooling</span></div><div class="chip-row"><a class="ghost-link" href="/">Back to board</a></div><div class="view-chip-row" style="margin-top:12px;">${filterLinks}</div><div class="sub" style="margin-top:12px;"><strong>Protected-route hits</strong> means requests that passed through strict auth checks. It is not itself an error counter.</div><div class="sub" style="margin-top:10px;">Started: ${esc(formatDateTime(lifecycle.startedAt))} · Last cleared: ${esc(formatDateTime(lifecycle.lastClearedAt) || 'Never')}</div><form method="POST" action="/internal/security-report/reset" style="margin-top:12px;"><button type="submit">Reset diagnostics counters</button></form></div></div><div class="four-col section"><div class="card soft"><div class="label">Failure total</div><div class="metric">${esc(failures.total ?? 0)}</div><div class="sub">All auth-context and permission failures in the active window.</div></div><div class="card soft"><div class="label">Missing user strict</div><div class="metric">${esc(failures.missingUserStrict ?? 0)}</div><div class="sub">Requests blocked because no user identity was present.</div></div><div class="card soft"><div class="label">Denied</div><div class="metric">${esc(failures.denied ?? 0)}</div><div class="sub">Requests with user identity but insufficient permission.</div></div><div class="card soft"><div class="label">Unsafe fallback traffic</div><div class="metric">${esc((summary.defaultUserHits ?? 0) + (summary.fallbackNoUserHits ?? 0))}</div><div class="sub">Requests still leaning on default-user or no-user fallback paths.</div></div></div><div class="two-col section"><div class="card"><div class="section-title"><h2>Protected traffic by path</h2><span class="sub">Normal strict-auth route volume</span></div><table><thead><tr><th>Route</th><th>Strict hits</th><th>Total hits</th><th>Permissions</th><th>Last seen</th></tr></thead><tbody>${protectedRows}</tbody></table></div><div class="card"><div class="section-title"><h2>Fallback traffic by path</h2><span class="sub">Routes still leaning on default/fallback auth modes</span></div><table><thead><tr><th>Route</th><th>Default-user</th><th>No-user fallback</th><th>Total hits</th><th>Last seen</th></tr></thead><tbody>${fallbackRows}</tbody></table></div></div><div class="card section"><div class="section-title"><h2>Top failure events</h2><span class="sub">Route + user + permission</span></div><table><thead><tr><th>Outcome</th><th>Route</th><th>Permission</th><th>User</th><th>Hits</th><th>Last seen</th></tr></thead><tbody>${hotRows}</tbody></table></div><div class="card section"><div class="section-title"><h2>Failure concentration by path</h2><span class="sub">Prioritize hardening fixes here first</span></div><table><thead><tr><th>Route</th><th>Hits</th><th>Missing user</th><th>Denied</th><th>Permissions</th><th>Users</th><th>Last seen</th></tr></thead><tbody>${pathRows}</tbody></table></div>`;
}

module.exports = { buildSecurityReportBody };
