const { esc, formatMoney } = require('./utils');

function renderSidePanel({ title, subtitle = '', body = '', closeHref = '/' } = {}) {
  if (!title) return '';
  return `<div class="drawer-backdrop"></div><aside class="drawer drawer-wide"><div class="drawer-head"><div class="drawer-head-main"><a class="drawer-back" href="${esc(closeHref)}">← Back to board</a><div><h2>${esc(title)}</h2><div class="muted">${esc(subtitle)}</div></div></div><a class="drawer-close" href="${esc(closeHref)}" aria-label="Close panel"><span aria-hidden="true">✕</span><span>Close</span></a></div><div class="drawer-body">${body}</div></aside>`;
}

function buildBoardHref(baseSection, activeClientId, extras = {}) {
  const params = new URLSearchParams({ section: baseSection || 'operations' });
  if (activeClientId) params.set('clientId', activeClientId);
  Object.entries(extras).forEach(([key, value]) => {
    if (value == null || value === '') return;
    params.set(key, String(value));
  });
  return `/?${params.toString()}`;
}

function renderQueueShell({ eyebrow, title, subtitle, chips = [], metrics = [], summaryCards = '', tableTitle, tableHead, tableBody, emptyMessage = 'No rows found', actionBar = '' }) {
  return `<div class="card section compact"><div class="flex-between wrap"><div><div class="label">${esc(eyebrow || '')}</div><h2 class="panel-title">${esc(title || '')}</h2><div class="muted">${esc(subtitle || '')}</div></div><div class="view-chip-row tight">${chips.map((chip) => `<span class="view-chip ${chip.active ? 'active' : ''}">${esc(chip.label)}</span>`).join('')}</div></div>${metrics.length ? `<div class="hint-grid section-tight" style="grid-template-columns:repeat(${Math.max(1, Math.min(metrics.length, 4))},minmax(0,1fr));">${metrics.map((item) => `<div><div class="label">${esc(item.label)}</div><div class="value">${esc(item.value)}</div></div>`).join('')}</div>` : ''}${actionBar}</div>${summaryCards}<div class="card section"><h2>${esc(tableTitle || '')}</h2><table><thead><tr>${tableHead.map((label) => `<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${tableBody || `<tr><td colspan="${tableHead.length}" class="muted">${esc(emptyMessage)}</td></tr>`}</tbody></table></div>`;
}

function renderPanelHeader({ eyebrow = '', title = '', subtitle = '', chips = [], actions = [] }) {
  return `<div class="drawer-section"><div class="flex-between wrap"><div><div class="label">${esc(eyebrow)}</div><div class="people-name panel-title">${esc(title)}</div><div class="people-meta">${esc(subtitle)}</div></div><div class="view-chip-row tight">${chips.map((chip) => `<span class="view-chip ${chip.active ? 'active' : ''}">${esc(chip.label)}</span>`).join('')}</div></div>${actions.length ? `<div class="view-chip-row">${actions.map((action) => `<a class="view-chip" href="${esc(action.href)}">${esc(action.label)}</a>`).join('')}</div>` : ''}</div>`;
}

function renderQueueActionBar(actions = []) {
  if (!actions.length) return '';
  return `<div class="view-chip-row section-tight">${actions.map((action) => `<a class="view-chip" href="${esc(action.href)}">${esc(action.label)}</a>`).join('')}</div>`;
}

function renderSummaryMetricCards(items = []) {
  const icons = ['◉', '↗', '✓', '⚑', '•'];
  return `<div class="summary-grid section">${items.map((item, index) => `<div class="card summary-card"><div class="summary-card-header"><div class="summary-card-title"><span class="summary-kicker">${index === 0 ? 'Live' : 'Board'}</span><div class="label">${esc(item.label)}</div><div class="metric">${esc(item.value)}</div></div><div class="summary-card-icon" aria-hidden="true">${icons[index % icons.length]}</div></div><div class="summary-split"><div class="summary-trend">${index === 0 ? 'Primary signal' : 'Fast scan'}</div><div class="summary-note">${esc(item.note || 'Updated from current board scope')}</div></div></div>`).join('')}</div>`;
}

function renderPaymentQueueTable(rows = [], activeClientId = '', selectedPaymentId = '') {
  return rows.map((row) => `<tr class="queue-row ${selectedPaymentId === row.id ? 'active' : ''}"><td><div class="stack-md">${selectedPaymentId === row.id ? '<span class="focus-ring">Focused request</span>' : ''}<a href="${buildBoardHref('payments', activeClientId, { paymentRequestId: row.id })}" class="text-title-link">${esc(row.requestNo || row.id)}</a><div class="people-meta">${esc(row.id)}</div></div></td><td><div class="stack-sm"><div class="text-strong-sm">${esc(row.bookingJob?.bookingNumber || '—')}</div><div class="people-meta">${esc(row.bookingJob?.client?.name || 'Board-linked')}</div></div></td><td><div class="stack-sm"><div class="text-strong-sm">${esc(row.inspector?.fullName || '—')}</div><div class="people-meta">Inspector</div></div></td><td><span class="signal ${row.requestStatus === 'PAID' ? 'green' : row.requestStatus === 'APPROVED' ? 'blue' : row.requestStatus?.includes('PENDING') ? 'amber' : 'slate'}">${esc(row.requestStatus || '—')}</span></td><td><div class="text-strong-sm">${formatMoney(row.totalRequestedAmount ?? 0, row.currencyClaim || 'USD')}</div><div class="people-meta">Requested</div></td><td><div class="text-strong-sm">${formatMoney(row.totalApprovedAmount ?? 0, row.currencyClaim || 'USD')}</div><div class="people-meta">Approved</div></td><td><div class="people-meta">${esc((row.availableActionKeys || []).join(' · ') || 'No actions')}</div></td></tr>`).join('');
}

module.exports = {
  renderSidePanel,
  buildBoardHref,
  renderQueueShell,
  renderPanelHeader,
  renderQueueActionBar,
  renderSummaryMetricCards,
  renderPaymentQueueTable,
};
