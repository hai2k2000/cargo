const { esc, formatDateTime } = require('./utils');

const PERMISSION_ROLES = ['SUPER_ADMIN','OPS_ADMIN','OPS_EDITOR','OPS_VIEWER','FINANCE_ADMIN','FINANCE_REVIEWER','INSPECTOR_PORTAL'];
const APP_PERMISSIONS = ['BOARD_VIEW','BOARD_MANAGE','BOOKING_VIEW','BOOKING_EDIT','BOOKING_WORKFLOW_TRANSITION','PAYMENT_REVIEW_COORDINATOR','PAYMENT_REVIEW_FINANCE','MASTER_DATA_MANAGE','WORKSPACE_MANAGE'];
const PERMISSION_DOMAINS = {
  board: ['BOARD_VIEW', 'BOARD_MANAGE'],
  booking: ['BOOKING_VIEW', 'BOOKING_EDIT', 'BOOKING_WORKFLOW_TRANSITION'],
  finance: ['PAYMENT_REVIEW_COORDINATOR', 'PAYMENT_REVIEW_FINANCE'],
  workspace: ['MASTER_DATA_MANAGE', 'WORKSPACE_MANAGE'],
};

function domainForPermission(permission) {
  return Object.entries(PERMISSION_DOMAINS).find(([, values]) => values.includes(permission))?.[0] || 'workspace';
}

function titleizeDomain(domain) {
  return domain.charAt(0).toUpperCase() + domain.slice(1);
}

function sourceBadge(active, label, tone = 'neutral') {
  const bg = active ? (tone === 'success' ? '#ecfdf3' : tone === 'danger' ? '#fef2f2' : '#eff6ff') : '#f8fafc';
  const border = active ? (tone === 'success' ? '#86efac' : tone === 'danger' ? '#fca5a5' : '#bfdbfe') : '#e5e7eb';
  const color = active ? (tone === 'success' ? '#166534' : tone === 'danger' ? '#b91c1c' : '#1d4ed8') : '#64748b';
  return `<span style="display:inline-flex;align-items:center;padding:4px 8px;border-radius:999px;border:1px solid ${border};background:${bg};color:${color};font-size:12px;font-weight:700;">${esc(label)}</span>`;
}

function renderPermissionMatrix(selectedUser) {
  const breakdown = selectedUser?.permissionBreakdown || APP_PERMISSIONS.map((permission) => ({ permission, sources: { legacyRole: false, permissionRole: false, explicitGrant: null }, effective: false }));
  const inferredPermissionRole = breakdown.find((item) => item.sources?.inferredPermissionRole)?.sources?.inferredPermissionRole || null;
  const groups = Object.keys(PERMISSION_DOMAINS).map((domain) => ({
    domain,
    items: breakdown.filter((item) => domainForPermission(item.permission) === domain),
  })).filter((group) => group.items.length);

  return groups.map((group) => {
    const rows = group.items.map((item) => {
      const explicit = item.sources?.explicitGrant || null;
      const explicitChip = explicit
        ? sourceBadge(true, explicit.granted ? `Explicit allow${explicit.note ? ` · ${explicit.note}` : ''}` : `Explicit deny${explicit.note ? ` · ${explicit.note}` : ''}`, explicit.granted ? 'success' : 'danger')
        : sourceBadge(false, 'No explicit override');
      return `<tr>
        <td><strong>${esc(item.permission)}</strong></td>
        <td>${item.effective ? sourceBadge(true, 'ALLOW', 'success') : sourceBadge(true, 'DENY', 'danger')}</td>
        <td>${item.sources?.legacyRole ? sourceBadge(true, selectedUser.role || 'Internal role') : sourceBadge(false, '—')}</td>
        <td>${item.sources?.permissionRole ? sourceBadge(true, selectedUser.permissionRole || inferredPermissionRole || 'Access role') : sourceBadge(false, '—')}</td>
        <td>${explicitChip}</td>
      </tr>`;
    }).join('');
    return `<div class="section" style="padding:0;">
      <div class="section-title" style="padding:16px 16px 0;"><h3>${esc(titleizeDomain(group.domain))} permissions</h3><span class="sub">Grouped by area, with source + final access result</span></div>
      <div style="padding:12px 16px 16px;overflow:auto;">
        <table>
          <thead><tr><th>Permission</th><th>Final access</th><th>Internal role</th><th>Access role</th><th>Explicit grant</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
  }).join('');
}

function renderActivityLog(selectedUser) {
  const rows = (selectedUser?.permissionActivityLogs || []).map((log) => {
    const actor = log.actorUser?.fullName || log.actorUser?.email || log.actorUserId || 'System';
    const oldValue = log.oldDataJson ? `<pre style="margin:0;white-space:pre-wrap;word-break:break-word;">${esc(JSON.stringify(log.oldDataJson, null, 2))}</pre>` : '<span class="muted">—</span>';
    const newValue = log.newDataJson ? `<pre style="margin:0;white-space:pre-wrap;word-break:break-word;">${esc(JSON.stringify(log.newDataJson, null, 2))}</pre>` : '<span class="muted">—</span>';
    const meta = log.metadataJson ? `<div class="muted" style="margin-top:6px;font-size:12px;">${esc(JSON.stringify(log.metadataJson))}</div>` : '';
    return `<tr>
      <td>${esc(log.action)}</td>
      <td>${esc(actor)}</td>
      <td>${oldValue}</td>
      <td>${newValue}${meta}</td>
      <td>${esc(formatDateTime(log.createdAt))}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="5" class="muted">No permission admin activity yet.</td></tr>';
  return `<div class="section"><div class="section-title"><h3>Permission activity log</h3><span class="sub">Recent admin changes for this user</span></div><table><thead><tr><th>Action</th><th>Actor</th><th>Before</th><th>After</th><th>At</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function buildPermissionAdminBody({ users = [], selectedUser = null, filters = {} }) {
  const q = filters.q || '';
  const userRows = users.map((user) => `<tr><td><a href="/internal/permissions?userId=${esc(user.id)}${q ? `&q=${encodeURIComponent(q)}` : ''}">${esc(user.fullName || user.email || user.id)}</a></td><td>${esc(user.email || '—')}</td><td>${esc(user.role || '—')}</td><td>${esc(user.permissionRole || '—')}</td><td>${esc(user.status || '—')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No users found.</td></tr>';
  const grants = selectedUser?.permissionGrants || [];
  const inferredPermissionRole = (selectedUser?.permissionBreakdown || []).find((item) => item.sources?.inferredPermissionRole)?.sources?.inferredPermissionRole || null;
  const grantRows = grants.map((grant) => `<tr><td>${esc(grant.permission)}</td><td>${esc(grant.granted ? 'ALLOW' : 'DENY')}</td><td>${esc(grant.note || '—')}</td><td>${esc(formatDateTime(grant.updatedAt || grant.createdAt))}</td><td><form method="POST" action="/internal/permissions/grants/delete"><input type="hidden" name="userId" value="${esc(selectedUser.id)}" /><input type="hidden" name="permission" value="${esc(grant.permission)}" /><button type="submit">Remove</button></form></td></tr>`).join('') || '<tr><td colspan="5" class="muted">No explicit grants yet.</td></tr>';
  const effective = (selectedUser?.effectivePermissions || []).map((item) => `<span class="pill">${esc(item)}</span>`).join('') || '<span class="muted">No effective permissions</span>';

  return `<div class="hero section"><div class="card soft"><div class="label">Internal admin</div><h1 class="hero-title">Access Roles</h1><div class="sub">Manage access roles, explicit grants, access sources, and permission activity for each user.</div><div class="chip-row"><a class="ghost-link" href="/">Back to board</a><a class="ghost-link" href="/internal/security-report">Open security report</a></div></div></div>
  <div class="two-col section">
    <div class="card">
      <div class="section-title"><h2>Users</h2><span class="sub">Filter and pick a user to manage access</span></div>
      <form method="GET" action="/internal/permissions" class="grid" style="padding-bottom:12px;">
        ${selectedUser ? `<input type="hidden" name="userId" value="${esc(selectedUser.id)}" />` : ''}
        <input name="q" value="${esc(q)}" placeholder="Search by name, email, title" />
        <button type="submit">Search</button>
      </form>
      <div class="muted" style="padding-bottom:12px;">${esc(users.length)} user(s) shown${q ? ` for “${q}”` : ''}</div>
      <table><thead><tr><th>Name</th><th>Email</th><th>Internal role</th><th>Access role</th><th>Status</th></tr></thead><tbody>${userRows}</tbody></table>
    </div>
    <div class="card">
      <div class="section-title"><h2>User access detail</h2><span class="sub">Role, overrides, source matrix, and final permissions</span></div>
      ${selectedUser ? `<div class="info-grid"><div><div class="label">Name</div><div class="value">${esc(selectedUser.fullName || '—')}</div></div><div><div class="label">Email</div><div class="value">${esc(selectedUser.email || '—')}</div></div><div><div class="label">Internal role</div><div class="value">${esc(selectedUser.role || '—')}</div></div><div><div class="label">Access role</div><div class="value">${esc(selectedUser.permissionRole || (inferredPermissionRole ? `${inferredPermissionRole} (suggested)` : '—'))}</div></div></div>
      <div class="section" style="padding-top:12px;"><form method="POST" action="/internal/permissions/role" class="grid"><input type="hidden" name="userId" value="${esc(selectedUser.id)}" /><select name="permissionRole"><option value="">No access role</option>${PERMISSION_ROLES.map((role) => `<option value="${role}" ${selectedUser.permissionRole === role ? 'selected' : ''}>${role}</option>`).join('')}</select><button type="submit">Save access role</button></form></div>
      <div class="section"><div class="label">Effective permissions</div><div class="chip-row">${effective}</div></div>
      <div class="section"><div class="section-title"><h3>Add / update explicit grant</h3><span class="sub">Use overrides only when the default access role is not enough</span></div><form method="POST" action="/internal/permissions/grants/upsert" class="grid"><input type="hidden" name="userId" value="${esc(selectedUser.id)}" /><select name="permission">${APP_PERMISSIONS.map((perm) => `<option value="${perm}">${perm}</option>`).join('')}</select><select name="granted"><option value="true">ALLOW</option><option value="false">DENY</option></select><input name="note" placeholder="Optional note" /><button type="submit">Save grant</button></form></div>
      <div class="section"><div class="section-title"><h3>Explicit grants</h3><span class="sub">Current overrides</span></div><table><thead><tr><th>Permission</th><th>Mode</th><th>Note</th><th>Updated</th><th></th></tr></thead><tbody>${grantRows}</tbody></table></div>
      ${renderPermissionMatrix(selectedUser)}
      ${renderActivityLog(selectedUser)}` : '<div class="muted">Select a user from the left table.</div>'}
    </div>
  </div>`;
}

module.exports = { buildPermissionAdminBody };
