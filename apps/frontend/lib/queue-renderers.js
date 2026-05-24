const { esc, formatDateTime } = require('./utils');
const { buildBoardHref } = require('./board-ui');

function renderAlertMonitoringRow(row, activeSection = 'alerts', selectedAlertId = '') {
  const entityLink = row.paymentRequest?.id
    ? `<a href="${buildBoardHref('payments', '', { paymentRequestId: row.paymentRequest.id })}">${esc(row.paymentRequest.requestNo || row.paymentRequest.id)}</a>`
    : row.bookingJob?.id
      ? `<a href="/booking-jobs/${esc(row.bookingJob.id)}">${esc(row.bookingJob.bookingNumber || row.bookingJob.id)}</a>`
      : '—';
  return `<tr class="queue-row ${selectedAlertId === row.id ? 'active' : ''}">
    <td><div class="stack-md">${selectedAlertId === row.id ? '<span class="focus-ring">Focused alert</span>' : ''}<a href="${buildBoardHref(activeSection, '', { alertId: row.id })}" class="text-title-link">${esc(row.title || row.id)}</a><div class="people-meta">${esc(row.id)}</div></div></td>
    <td><div class="stack-sm"><span class="signal ${row.severity === 'CRITICAL' || row.severity === 'HIGH' ? 'red' : row.severity === 'MEDIUM' ? 'amber' : 'slate'}">${esc(row.severity || '—')}</span><div class="people-meta">Priority ${esc(row.priority?.level || 'low')} · score ${esc(row.priority?.score ?? 0)}</div></div></td>
    <td><span class="signal ${row.status === 'OPEN' ? 'red' : row.status === 'ACKNOWLEDGED' ? 'amber' : 'green'}">${esc(row.status || '—')}</span></td>
    <td><div class="text-strong-sm">${esc(row.alertType || '—')}</div></td>
    <td><div class="stack-sm"><div class="text-strong-sm">${entityLink}</div><div class="people-meta">Linked entity</div></div></td>
    <td><div class="text-strong-sm">${esc(formatDateTime(row.detectedAt))}</div><div class="people-meta">Detected</div></td>
    <td><div class="text-strong-sm">${esc(row.detectedBy || '—')}</div><div class="people-meta">Source</div></td>
  </tr>`;
}

function renderAlertQueueTable(rows = [], activeSection = 'alerts', selectedAlertId = '') {
  return rows.map((row) => renderAlertMonitoringRow(row, activeSection, selectedAlertId)).join('');
}

module.exports = {
  renderAlertMonitoringRow,
  renderAlertQueueTable,
};
