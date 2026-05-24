function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function normalizePermissionHint(value) {
  return String(value || '').trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toUpperCase();
}

function isRaPtTitleLike(value) {
  const titleHint = normalizePermissionHint(value);
  if (!titleHint) return false;
  return titleHint.includes('ASSISTANT MANAGER')
    || titleHint.includes('REPORTING ASSISTANT')
    || titleHint.includes('RA PT')
    || titleHint.includes('RA/PT')
    || titleHint.includes('RAPT');
}

function formatMoney(value, currency = 'USD') {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return `0 ${currency}`;
  return `${num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${currency}`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return esc(value);
  return date.toISOString().slice(0, 10);
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return esc(value);
  return date.toISOString().replace('T', ' ').slice(0, 16);
}

function renderInfoGrid(items) {
  return `<div class="info-grid">${items.map((item) => `<div class="info-card"><div class="label">${esc(item.label)}</div><div class="value">${item.value}</div></div>`).join('')}</div>`;
}

function renderListTable(title, headers, rows, emptyText = 'No data') {
  return `<div class="card section">
    <div class="section-row-head"><h2>${esc(title)}</h2><div class="sub">${rows.length} row(s)</div></div>
    <table>
      <thead><tr>${headers.map((header) => `<th>${esc(header)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.length ? rows.join('') : `<tr><td colspan="${headers.length}" class="muted">${esc(emptyText)}</td></tr>`}
      </tbody>
    </table>
  </div>`;
}

module.exports = {
  esc,
  normalizePermissionHint,
  isRaPtTitleLike,
  formatMoney,
  formatDate,
  formatDateTime,
  renderInfoGrid,
  renderListTable,
};
