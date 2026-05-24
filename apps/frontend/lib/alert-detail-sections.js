const { esc, formatDateTime, renderInfoGrid } = require('./utils');
const { renderSoftMetricCards } = require('./detail-page-ui');

function buildAlertDetailBody(detail) {
  const canMutate = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'DISMISSED'];
  const bookingLink = detail.bookingJob?.id
    ? `<a href="/booking-jobs/${esc(detail.bookingJob.id)}">Open booking ${esc(detail.bookingJob.bookingNumber || detail.bookingJob.id)}</a>`
    : '<span class="muted">No booking deep link</span>';
  const paymentLink = detail.paymentRequest?.id
    ? `<a href="/payment-requests/${esc(detail.paymentRequest.id)}">Open payment request ${esc(detail.paymentRequest.requestNo || detail.paymentRequest.id)}</a>`
    : '<span class="muted">No payment request deep link</span>';
  const relatedSignals = [
    detail.severity ? { label: 'Severity', value: detail.severity, tone: ['CRITICAL', 'HIGH'].includes(detail.severity) ? 'danger' : 'warning' } : null,
    detail.status ? { label: 'Status', value: detail.status, tone: detail.status === 'RESOLVED' || detail.status === 'DISMISSED' ? '' : 'status' } : null,
    detail.alertType ? { label: 'Type', value: detail.alertType, tone: '' } : null,
    { label: 'Priority', value: `${detail.priority?.level || 'low'} · ${detail.priority?.score ?? 0}`, tone: '' },
  ].filter(Boolean);
  const timelineRows = [
    { label: 'Detected at', value: formatDateTime(detail.detectedAt) },
    { label: 'Resolved at', value: formatDateTime(detail.resolvedAt) },
    { label: 'Created at', value: formatDateTime(detail.createdAt) },
    { label: 'Updated at', value: formatDateTime(detail.updatedAt) },
  ]
    .filter((row) => row.value && row.value !== '—')
    .map((row) => `<tr><td>${esc(row.label)}</td><td>${esc(row.value)}</td></tr>`);

  return `<div class="hero section"><div class="card hero-card"><div class="eyebrow">Issue detail</div><div class="hero-topline"><h1>${esc(detail.title || detail.id)}</h1><span class="pill ${['CRITICAL', 'HIGH'].includes(detail.severity) ? 'danger' : detail.status === 'RESOLVED' || detail.status === 'DISMISSED' ? '' : 'warning'}">${esc(detail.severity || detail.status || 'Issue')}</span></div><div class="sub">${esc(detail.description || 'No description')}</div><div class="status-row">${relatedSignals.map((item) => `<span class="pill ${item.tone}">${esc(item.label)} · ${esc(item.value)}</span>`).join('')}</div><div class="kpis"><div class="metric-card emphasis"><div class="label">Priority score</div><div class="metric">${esc(detail.priority?.score ?? 0)}</div></div><div class="metric-card"><div class="label">Queue status</div><div class="metric">${esc(detail.status || '—')}</div></div><div class="metric-card"><div class="label">Linked items</div><div class="metric">${esc([detail.bookingJob?.id, detail.paymentRequest?.id].filter(Boolean).length)}</div></div></div></div><div class="stack"><div class="card"><div class="section-banner"><h2>Queue overview</h2><span class="muted">Board → queue → detail</span></div>${renderSoftMetricCards([{ label: 'Severity', value: detail.severity || '—' }, { label: 'Issue Type', value: detail.alertType || '—' }, { label: 'Detected by', value: detail.detectedBy || '—' }])}<div class="sub" style="margin-top:12px;">This issue detail page now uses the same lighter language as booking and payment pages.</div></div><div class="card"><div class="section-banner"><h2>Quick links</h2><span class="muted">Jump without losing context</span></div><div class="quick-links">${bookingLink}${paymentLink}</div>${detail.resolvedByUser?.fullName ? `<div class="section-tight"><div class="label">Resolved by</div><div class="value">${esc(detail.resolvedByUser.fullName)}</div></div>` : ''}</div></div></div><div class="two-col section"><div class="card"><div class="section-title"><h2>Issue context</h2><span class="sub">Operational snapshot</span></div>${renderInfoGrid([{ label: 'Detected by', value: esc(detail.detectedBy || '—') },{ label: 'Detected at', value: esc(formatDateTime(detail.detectedAt)) },{ label: 'Resolved at', value: esc(formatDateTime(detail.resolvedAt)) },{ label: 'Resolved by', value: esc(detail.resolvedByUser?.fullName || '—') },{ label: 'Booking', value: esc(detail.bookingJob?.bookingNumber || '—') },{ label: 'Payment request', value: esc(detail.paymentRequest?.requestNo || '—') },{ label: 'Booking cost status', value: esc(detail.bookingJob?.costStatus || '—') },{ label: 'Payment status', value: esc(detail.paymentRequest?.requestStatus || '—') }])}</div><div class="card"><div class="section-title"><h2>Timeline</h2><span class="sub">Issue timing</span></div><table><thead><tr><th>Event</th><th>At</th></tr></thead><tbody>${timelineRows.join('') || '<tr><td colspan="2" class="muted">No timeline timestamps yet</td></tr>'}</tbody></table></div></div><div class="two-col section"><div class="card"><div class="section-title"><h2>Linked records</h2><span class="sub">Where to go next</span></div>${renderInfoGrid([{ label: 'Booking id', value: esc(detail.bookingJob?.id || '—') },{ label: 'Booking number', value: esc(detail.bookingJob?.bookingNumber || '—') },{ label: 'Client', value: esc(detail.bookingJob?.client?.name || '—') },{ label: 'Payment request id', value: esc(detail.paymentRequest?.id || '—') },{ label: 'Payment request no', value: esc(detail.paymentRequest?.requestNo || '—') },{ label: 'Current payment status', value: esc(detail.paymentRequest?.requestStatus || '—') }])}</div><div class="card"><div class="section-title"><h2>Update status</h2><span class="sub">Queue control</span></div><form method="POST" action="/alerts/${encodeURIComponent(detail.id)}/status" class="grid"><label class="field-stack"><div class="label">Issue status</div><select name="status">${canMutate.map((status) => `<option value="${esc(status)}" ${status === detail.status ? 'selected' : ''}>${esc(status)}</option>`).join('')}</select><div class="field-help">Use the same status list as the issue queue so detail actions stay predictable.</div></label><button type="submit">Update issue status</button></form></div></div>`;
}

module.exports = {
  buildAlertDetailBody,
};
