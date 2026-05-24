const { esc, formatMoney, formatDateTime } = require('./utils');
const { renderPanelHeader, buildBoardHref } = require('./board-ui');

function buildBookingPanelBody({ selectedBoardRow, activeClientId, renderSignalBadges, inspectors = [], users = [], clientPartners = [], clientLocations = [] }) {
  if (!selectedBoardRow) return '';
  const userSelect = (name, selectedId, placeholder) => `<label class="field-stack"><div class="label">${esc(placeholder)}</div><select name="${esc(name)}"><option value="">${esc(placeholder)}</option>${users.map((user) => `<option value="${esc(user.id)}" ${selectedId === user.id ? 'selected' : ''}>${esc(user.fullName || user.email || user.id)}${user.role ? ` · ${esc(user.role)}` : ''}</option>`).join('')}</select></label>`;
  const inspectorSelect = `<label class="field-stack"><div class="label">Lead inspector</div><select name="leadInspectorId"><option value="">Select inspector</option>${inspectors.map((inspector) => `<option value="${esc(inspector.id)}" ${selectedBoardRow.leadInspectorId === inspector.id ? 'selected' : ''}>${esc(inspector.fullName || inspector.email || inspector.id)}${inspector.country ? ` · ${esc(inspector.country)}` : ''}</option>`).join('')}</select></label>`;
  const partnerOptions = clientPartners.filter((item) => item.clientId === selectedBoardRow.clientId && item.status !== 'INACTIVE').map((item) => `<option value="${esc(item.id)}" ${selectedBoardRow.partnerId === item.id ? 'selected' : ''}>${esc(item.companyName)}${item.contactPerson ? ` · ${esc(item.contactPerson)}` : ''}</option>`).join('');
  const locationOptions = clientLocations.filter((item) => item.clientId === selectedBoardRow.clientId && item.status !== 'INACTIVE' && (!selectedBoardRow.partnerId || !item.partnerId || item.partnerId === selectedBoardRow.partnerId)).map((item) => `<option value="${esc(item.id)}" ${selectedBoardRow.locationId === item.id ? 'selected' : ''}>${esc(item.locationName)}${item.locationType ? ` · ${esc(item.locationType)}` : ''}</option>`).join('');
  return `
    ${renderPanelHeader({ eyebrow: 'Focused booking', title: selectedBoardRow.poNo, subtitle: `${selectedBoardRow.clientName || '—'} · ${selectedBoardRow.country || '—'}`, chips: [{ label: 'Operations', active: true }, { label: 'Focused row', active: true }], actions: [{ label: 'Open full case', href: `/booking-jobs/${selectedBoardRow.bookingId}` }, ...(selectedBoardRow.paymentRequestId ? [{ label: 'Open payment panel', href: buildBoardHref('payments', activeClientId, { paymentRequestId: selectedBoardRow.paymentRequestId }) }] : []), ...(selectedBoardRow.hasAlerts ? [{ label: 'Open alert queue', href: buildBoardHref('alerts', activeClientId) }] : [])] })}
    <div class="drawer-section">
      <div class="hint-grid">
        <div><div class="label">Stage</div><div class="value">${esc(selectedBoardRow.caseStage || '—')}</div></div>
        <div><div class="label">Substatus</div><div class="value">${esc(selectedBoardRow.caseSubstatus || '—')}</div></div>
        <div><div class="label">Coordinator</div><div class="value">${esc(selectedBoardRow.coordinatorName || '—')}</div></div>
        <div><div class="label">Inspector</div><div class="value">${esc(selectedBoardRow.inspectorName || '—')}</div></div>
        <div><div class="label">Partner</div><div class="value">${esc(selectedBoardRow.partnerName || selectedBoardRow.supplierName || '—')}</div></div>
        <div><div class="label">Location</div><div class="value">${esc(selectedBoardRow.locationName || '—')}</div></div>
      </div>
    </div>
    <div class="drawer-section">
      <div class="label">Signals</div>
      <div>${renderSignalBadges(selectedBoardRow)}</div>
      <div class="preview-sample">${esc(selectedBoardRow.nextAction || '—')}</div>
      <div class="muted">${esc(selectedBoardRow.checkText || 'No active check message')}</div>
      <div class="people-meta" style="margin-top:8px;">${esc([selectedBoardRow.partnerContact && selectedBoardRow.partnerContact !== '—' ? `Contact: ${selectedBoardRow.partnerContact}` : '', selectedBoardRow.locationType && selectedBoardRow.locationType !== '—' ? `Type: ${selectedBoardRow.locationType}` : ''].filter(Boolean).join(' · ') || 'No structured partner/location detail yet')}</div>
    </div>
    <form method="POST" action="/booking-jobs/${encodeURIComponent(selectedBoardRow.bookingId)}/update" class="drawer-section" data-quick-case-form data-booking-id="${esc(selectedBoardRow.bookingId)}">
      <div class="label">Quick edit case</div>
      <div class="field-help">Update core ownership and next-step fields without leaving the board.</div>
      ${userSelect('coordinatorUserId', selectedBoardRow.coordinatorUserId, 'Coordinator')}
      ${userSelect('raPtOwnerUserId', selectedBoardRow.raPtOwnerUserId, 'RA/PT owner')}
      ${userSelect('currentOwnerUserId', selectedBoardRow.currentOwnerUserId, 'Current owner')}
      ${inspectorSelect}
      <label class="field-stack"><div class="label">Partner record</div><select name="partnerId"><option value="">No partner linked</option>${partnerOptions}</select></label>
      <label class="field-stack"><div class="label">Location record</div><select name="locationId"><option value="">No location linked</option>${locationOptions}</select></label>
      <label class="field-stack"><div class="label">Supplier snapshot</div><input name="supplierName" value="${esc(selectedBoardRow.partnerName && selectedBoardRow.partnerName !== '—' ? selectedBoardRow.partnerName : selectedBoardRow.supplierName || '')}" placeholder="Legacy fallback; usually mirror partner label" /></label>
      <label class="field-stack"><div class="label">Inspection date</div><input type="date" name="inspectionDateLast" value="${esc(selectedBoardRow.inspectionDate ? String(selectedBoardRow.inspectionDate).slice(0,10) : '')}" /></label>
      <label class="field-stack"><div class="label">Next action</div><textarea name="nextAction" placeholder="Next action" data-quick-next-action>${esc(selectedBoardRow.nextAction || '')}</textarea></label>
      <div class="drawer-foot"><div class="muted" data-quick-case-status>Ready</div><div class="drawer-foot-actions"><button type="submit">Save quick edit</button></div></div>
    </form>
    <div class="drawer-section">
      <div class="label">Open</div>
      <div class="muted">Use the shared action chips in the panel header to jump context without losing board scope.</div>
    </div>`;
}

function buildPaymentPanelBody({ selectedPayment, activeClientId }) {
  if (!selectedPayment) return '';
  return `
    ${renderPanelHeader({ eyebrow: 'Focused payment', title: selectedPayment.requestNo || selectedPayment.id, subtitle: `${selectedPayment.bookingJob?.bookingNumber || 'No booking'} · ${selectedPayment.inspector?.fullName || 'No inspector'}`, chips: [{ label: 'Payments', active: true }, { label: 'Focused row', active: true }], actions: [{ label: 'Open full detail', href: `/payment-requests/${selectedPayment.id}` }, ...(selectedPayment.bookingJob?.id ? [{ label: 'Open booking row', href: buildBoardHref('operations', activeClientId, { bookingId: selectedPayment.bookingJob.id }) }] : [])] })}
    <div class="drawer-section">
      <div class="hint-grid">
        <div><div class="label">Status</div><div class="value">${esc(selectedPayment.requestStatus || '—')}</div></div>
        <div><div class="label">Requested</div><div class="value">${formatMoney(selectedPayment.totalRequestedAmount ?? 0, selectedPayment.currencyClaim || 'USD')}</div></div>
        <div><div class="label">Approved</div><div class="value">${formatMoney(selectedPayment.totalApprovedAmount ?? 0, selectedPayment.currencyClaim || 'USD')}</div></div>
        <div><div class="label">Actions</div><div class="value">${esc((selectedPayment.availableActionKeys || []).length)}</div></div>
      </div>
    </div>
    <div class="drawer-section">
      <div class="label">Workflow</div>
      <div class="preview-sample">${esc((selectedPayment.availableActionKeys || []).join(', ') || 'No enabled actions')}</div>
    </div>`;
}

function buildAlertPanelBody({ selectedAlert, activeClientId }) {
  if (!selectedAlert) return '';
  return `
    ${renderPanelHeader({ eyebrow: 'Focused alert', title: selectedAlert.title || selectedAlert.id, subtitle: selectedAlert.description || 'No description', chips: [{ label: 'Alerts', active: true }, { label: 'Focused row', active: true }], actions: [...(selectedAlert.paymentRequest?.id ? [{ label: 'Open payment row', href: buildBoardHref('payments', activeClientId, { paymentRequestId: selectedAlert.paymentRequest.id }) }] : []), ...(selectedAlert.bookingJob?.id ? [{ label: 'Open booking row', href: buildBoardHref('operations', activeClientId, { bookingId: selectedAlert.bookingJob.id }) }] : []), { label: 'Open full detail', href: `/alerts/${selectedAlert.id}` }] })}
    <div class="drawer-section">
      <div class="hint-grid">
        <div><div class="label">Severity</div><div class="value">${esc(selectedAlert.severity || '—')}</div></div>
        <div><div class="label">Status</div><div class="value">${esc(selectedAlert.status || '—')}</div></div>
        <div><div class="label">Type</div><div class="value">${esc(selectedAlert.alertType || '—')}</div></div>
        <div><div class="label">Detected</div><div class="value">${esc(formatDateTime(selectedAlert.detectedAt))}</div></div>
      </div>
    </div>
    <div class="drawer-section">
      <div class="label">Linked entity</div>
      <div class="muted">Use the shared action chips in the panel header to move across related queue surfaces.</div>
    </div>`;
}

module.exports = {
  buildBookingPanelBody,
  buildPaymentPanelBody,
  buildAlertPanelBody,
};
