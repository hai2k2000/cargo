const { esc, formatMoney, formatDate, formatDateTime, renderInfoGrid } = require('./utils');

function formatPaymentLineType(type) {
  return {
    INSPECTION_FEE: 'Inspection fee',
    TRANSPORTATION: 'Transportation',
    PAYPAL_FEE: 'PayPal fee',
    BANK_TRANSFER_FEE: 'Bank transfer fee',
    OTHER_FEE: 'Other fee',
    OT_SURCHARGE: 'OT surcharge',
    HOTEL: 'Hotel',
    MEAL: 'Meal',
    EQUIPMENT: 'Equipment',
  }[type] || type || '—';
}

function formatPaymentAttachmentType(type) {
  return {
    INVOICE_FILE: 'Invoice file',
    RECEIPT: 'Receipt',
    SUPPORTING_DOC: 'Supporting doc',
    SCREENSHOT: 'Screenshot',
    PAYMENT_PROOF: 'Payment proof',
  }[type] || type || '—';
}

function renderProofGallery(detail) {
  const proofAttachments = (detail.attachments || []).filter((item) => item.attachmentType === 'PAYMENT_PROOF');
  const disbursements = detail.disbursements || [];
  return `<div class="grid action-grid section">
    <div class="card proof-hero">
      <h2>Payment proof</h2>
      <div class="muted">Make proof visibility immediate for finance and reconciliation follow-up.</div>
      <div class="hint-grid section-tight">
        <div><div class="label">Proof files</div><div class="value">${esc(proofAttachments.length)}</div></div>
        <div><div class="label">Disbursements</div><div class="value">${esc(disbursements.length)}</div></div>
      </div>
      ${proofAttachments.length ? `<div class="proof-grid section-tight">${proofAttachments.map((item) => `
        <a class="proof-card" href="${esc(item.fileUrl)}" target="_blank" rel="noreferrer">
          <div class="label">${esc(formatPaymentAttachmentType(item.attachmentType))}</div>
          <div class="proof-title">${esc(item.fileName)}</div>
          <div class="sub">Uploaded: ${esc(formatDateTime(item.uploadedAt || item.createdAt))}</div>
          <div class="sub">By: ${esc(item.uploadedByUser?.fullName || '—')}</div>
        </a>
      `).join('')}</div>` : '<div class="muted section-tight">No payment proof attached yet.</div>'}
    </div>
    <div class="card">
      <h2>Payment summary</h2>
      <div class="muted">Quick view of paid amount, payment method, and proof status.</div>
      <table class="section-tight">
        <thead><tr><th>Method</th><th>Amount</th><th>Paid at</th><th>Proof</th></tr></thead>
        <tbody>
          ${disbursements.length ? disbursements.map((row) => `<tr><td>${esc(row.paymentMethod || '—')}</td><td>${formatMoney(row.paidAmount ?? 0, row.currency || detail.currencyClaim || 'USD')}</td><td>${formatDateTime(row.paidAt)}</td><td>${row.paymentProofAttachment?.fileUrl ? `<a href="${esc(row.paymentProofAttachment.fileUrl)}" target="_blank" rel="noreferrer">${esc(row.paymentProofAttachment.fileName || 'Open proof')}</a>` : '—'}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">No disbursements yet</td></tr>'}
        </tbody>
      </table>
    </div>
  </div>`;
}

function renderAuditPanel(detail) {
  const actionEntries = Object.entries(detail.activitySummary?.actions || {}).sort((a, b) => b[1] - a[1]);
  const recentApprovals = (detail.approvalSteps || []).slice(0, 5).map((step) => `<tr>
    <td>${esc(step.stepType)}</td>
    <td>${esc(step.action)}</td>
    <td>${esc(step.actorUser?.fullName || '—')}</td>
    <td>${esc(formatDateTime(step.actedAt))}</td>
    <td>${esc(step.comment || '—')}</td>
  </tr>`);
  return `<div class="grid audit-grid section">
    <div class="card">
      <h2>Activity summary</h2>
      <div class="hint-grid section-tight">
        <div><div class="label">Latest activity</div><div class="value">${esc(detail.latestActivity?.action || '—')}</div></div>
        <div><div class="label">Latest actor</div><div class="value">${esc(detail.latestActivity?.actorUser?.fullName || '—')}</div></div>
        <div><div class="label">Latest at</div><div class="value">${esc(formatDateTime(detail.latestActivity?.createdAt))}</div></div>
        <div><div class="label">Activity events</div><div class="value">${esc(detail.activitySummary?.total ?? 0)}</div></div>
      </div>
      <div class="section-tight">
        <div class="label">Action frequency</div>
        ${actionEntries.length ? `<div class="chip-wrap">${actionEntries.map(([action, count]) => `<span class="pill">${esc(action)} · ${esc(count)}</span>`).join('')}</div>` : '<div class="muted">No activity counts yet.</div>'}
      </div>
    </div>

    <div class="card">
      <h2>Recent approval activity</h2>
      <table>
        <thead><tr><th>Step</th><th>Action</th><th>Actor</th><th>At</th><th>Comment</th></tr></thead>
        <tbody>
          ${recentApprovals.length ? recentApprovals.join('') : '<tr><td colspan="5" class="muted">No approval activity yet</td></tr>'}
        </tbody>
      </table>
    </div>
  </div>`;
}

function renderActionForms(detail) {
  const enabledActions = (detail.availableActions || []).filter((action) => action.enabled);
  const disbursementOptions = (detail.disbursements || []).map((row) => `<option value="${esc(row.id)}">${esc(row.paymentMethod)} · ${esc(formatMoney(row.paidAmount, row.currency || detail.currencyClaim || 'USD'))} · ${esc(formatDateTime(row.paidAt))}</option>`).join('');
  const requestedAmount = Number(detail.reconciliationSummary?.totalRequestedAmount ?? detail.totalRequestedAmount ?? 0);
  const approvedAmount = Number(detail.reconciliationSummary?.totalApprovedAmount ?? detail.totalApprovedAmount ?? requestedAmount);
  const disbursedAmount = Number(detail.reconciliationSummary?.totalDisbursedAmount ?? 0);
  const remainingPayable = Number(detail.reconciliationSummary?.remainingPayableAmount ?? approvedAmount);
  const suggestedPaidAmount = remainingPayable > 0 ? remainingPayable : approvedAmount;
  const suggestedPaidAt = new Date().toISOString().slice(0, 16);
  const bookingLink = detail.bookingJobId ? `<a href="/booking-jobs/${esc(detail.bookingJobId)}">Open booking</a>` : '<span class="muted">No booking deep link</span>';
  const alertLink = detail.alerts?.[0]?.id ? `<a href="/alerts/${esc(detail.alerts[0].id)}">Open latest alert</a>` : '<span class="muted">No open alert</span>';

  return `<div class="grid action-grid section">
    <div class="card">
      <h2>Next actions</h2>
      <div class="muted">Use these when the payment request has genuinely moved forward.</div>
      <div class="quick-links">
        ${bookingLink}
        ${alertLink}
      </div>
      <div class="hint-grid section-tight">
        <div><div class="label">Requested</div><div class="value">${esc(formatMoney(requestedAmount, detail.currencyClaim || 'USD'))}</div></div>
        <div><div class="label">Approved</div><div class="value">${esc(detail.totalApprovedAmount == null ? '—' : formatMoney(approvedAmount, detail.currencyClaim || 'USD'))}</div></div>
        <div><div class="label">Disbursed</div><div class="value">${esc(formatMoney(disbursedAmount, detail.currencyClaim || 'USD'))}</div></div>
        <div><div class="label">Remaining</div><div class="value">${esc(formatMoney(remainingPayable, detail.currencyClaim || 'USD'))}</div></div>
      </div>
      ${enabledActions.length ? enabledActions.map((action) => `
        <form method="POST" action="/payment-requests/${encodeURIComponent(detail.id)}/actions/${encodeURIComponent(action.action)}" class="action-form">
          <div class="form-head">
            <div>
              <div class="label">${esc(action.label)}</div>
              <div class="muted">${esc(action.nextStatus ? `Next status: ${action.nextStatus}` : 'Payment action')}</div>
            </div>
            <span class="pill">${esc(action.action)}</span>
          </div>
          ${['coordinator-reject', 'finance-reject'].includes(action.action) ? '<textarea name="reason" placeholder="Reason / note" required></textarea>' : ''}
          ${action.action === 'finance-approve' ? `<div class="muted">Suggested = requested total. Adjust if finance approves a different amount.</div><input name="approvedAmount" type="number" step="0.01" min="0" placeholder="Approved amount" value="${esc(requestedAmount)}" required />` : ''}
          ${action.action === 'mark-paid' ? `<div class="muted">Suggested = remaining payable. Use this when the request is being settled now.</div><input name="approvedAmount" type="number" step="0.01" min="0" placeholder="Approved amount (optional)" value="${esc(suggestedPaidAmount)}" /><input name="paidAt" type="datetime-local" value="${esc(suggestedPaidAt)}" /><input name="transactionReference" placeholder="Transaction reference" /><textarea name="notes" placeholder="Payment note"></textarea>` : ''}
          <button type="submit">${esc(action.label)}</button>
        </form>`).join('') : '<div class="callout" style="margin-top:12px;"><strong>No action is available right now.</strong> This request already looks stable, so the next useful step is usually proof or activity follow-up instead of a status change.</div>'}
    </div>

    <div class="card">
      <h2>Upload Payment Proof</h2>
      <div class="muted">Use this after a payment is recorded. If no row is selected, the latest payment record is used automatically.</div>
      <div class="hint-grid section-tight">
        <div><div class="label">Request status</div><div class="value">${esc(detail.requestStatus || '—')}</div></div>
        <div><div class="label">Missing proof</div><div class="value">${esc(detail.reconciliationSummary?.isFullyPaid && !detail.disbursements?.some((row) => row.paymentProofAttachment?.fileUrl) ? 'YES' : 'NO')}</div></div>
      </div>
      <form method="POST" action="/payment-requests/${encodeURIComponent(detail.id)}/queue-attach-proof" class="action-form">
        <input name="fileName" placeholder="File name" required />
        <input name="fileUrl" placeholder="File URL" required />
        <input name="mimeType" placeholder="MIME type (optional)" />
        <textarea name="notes" placeholder="Proof note (optional)"></textarea>
        <select name="paymentDisbursementId"><option value="">Latest disbursement</option>${disbursementOptions}</select>
        <button type="submit">Upload Payment Proof</button>
      </form>
    </div>
  </div>`;
}

function buildPaymentRequestDetailBody(detail) {
  const requested = formatMoney(detail.reconciliationSummary?.totalRequestedAmount ?? detail.totalRequestedAmount ?? 0, detail.currencyClaim || 'USD');
  const approved = detail.reconciliationSummary?.totalApprovedAmount == null && detail.totalApprovedAmount == null ? '—' : formatMoney(detail.reconciliationSummary?.totalApprovedAmount ?? detail.totalApprovedAmount ?? 0, detail.currencyClaim || 'USD');
  const disbursed = formatMoney(detail.reconciliationSummary?.totalDisbursedAmount || 0, detail.currencyClaim || 'USD');
  const headerActions = (detail.availableActions || []).map((action) => `<span class="pill">${esc(action.label)}</span>`).join(' ') || '<span class="muted">No enabled actions</span>';
  const proofMissing = detail.reconciliationSummary?.isFullyPaid && !detail.disbursements?.some((row) => row.paymentProofAttachment?.fileUrl);
  const overpaid = Boolean(detail.reconciliationSummary?.isOverpaid);
  const openAlerts = Number(detail.alertSummary?.open ?? detail.alertSummary?.openCount ?? 0);
  const riskFlags = [
    proofMissing ? 'Missing proof' : null,
    overpaid ? 'Overpaid' : null,
    openAlerts ? `${openAlerts} open alert${openAlerts > 1 ? 's' : ''}` : null,
  ].filter(Boolean);
  const lineRows = (detail.lines || []).map((line) => `<tr><td>${esc(formatPaymentLineType(line.lineType))}</td><td>${esc(line.description)}</td><td>${esc(line.quantity ?? '—')}</td><td>${esc(line.unit || '—')}</td><td>${formatMoney(line.amount ?? 0, line.currency || detail.currencyClaim || 'USD')}</td><td>${formatMoney(line.amountUsd ?? line.amount ?? 0, 'USD')}</td></tr>`);
  const hasOperationalData = Boolean((detail.lines || []).length || (detail.invoices || []).length || (detail.attachments || []).length || (detail.disbursements || []).length || (detail.approvalSteps || []).length || (detail.alerts || []).length);
  const invoiceRows = (detail.invoices || []).map((invoice) => `<tr><td>${esc(invoice.invoiceNumber || '—')}</td><td>${formatDate(invoice.invoiceDate)}</td><td>${esc(invoice.vendorName || '—')}</td><td>${formatMoney(invoice.invoiceAmount ?? 0, invoice.currency || detail.currencyClaim || 'USD')}</td><td>${esc(invoice.status || '—')}</td></tr>`);
  const attachmentRows = (detail.attachments || []).map((attachment) => `<tr><td>${esc(formatPaymentAttachmentType(attachment.attachmentType))}</td><td><a href="${esc(attachment.fileUrl)}" target="_blank" rel="noreferrer">${esc(attachment.fileName)}</a></td><td>${formatDateTime(attachment.uploadedAt || attachment.createdAt)}</td><td>${esc(attachment.uploadedByUser?.fullName || '—')}</td></tr>`);
  const approvalRows = (detail.approvalSteps || []).map((step) => `<tr><td>${esc(step.stepType)}</td><td>${esc(step.action)}</td><td>${esc(step.actorUser?.fullName || '—')}</td><td>${formatDateTime(step.actedAt)}</td><td>${esc(step.comment || '—')}</td></tr>`);
  const alertRows = (detail.alerts || []).map((alert) => `<tr><td>${esc(alert.severity || '—')}</td><td>${esc(alert.title || '—')}</td><td>${esc(alert.status || '—')}</td><td>${formatDateTime(alert.detectedAt || alert.createdAt)}</td></tr>`);
  const proofMissingDisplay = proofMissing ? 'YES' : 'NO';
  const overpaidDisplay = overpaid ? 'YES' : 'NO';
  const openAlertsDisplay = detail.alertSummary?.open ?? detail.alertSummary?.openCount ?? 0;

  const heroSection = `<div class="hero section"><div class="card hero-card"><div class="eyebrow">Payments · Request detail</div><div class="hero-topline"><h1>${esc(detail.requestNo)}</h1><span class="pill status">${esc(detail.requestStatus || '—')}</span></div><div class="sub">Booking: <a href="/booking-jobs/${esc(detail.bookingJobId || '')}">${esc(detail.bookingJob?.bookingNumber || '—')}</a> · Inspector: ${esc(detail.inspector?.fullName || '—')}</div><div class="status-row">${riskFlags.map((flag) => `<span class="pill ${flag === 'Overpaid' ? 'danger' : 'warning'}">${esc(flag)}</span>`).join('')}${headerActions}</div><div class="kpis"><div class="metric-card emphasis"><div class="label">Requested</div><div class="metric">${esc(requested)}</div></div><div class="metric-card"><div class="label">Approved</div><div class="metric">${esc(approved)}</div></div><div class="metric-card"><div class="label">Paid</div><div class="metric">${esc(disbursed)}</div></div></div></div><div class="stack"><div class="card"><div class="section-banner"><h2>Quick context</h2><span class="muted">Live snapshot</span></div>${renderInfoGrid([{ label: 'Client', value: esc(detail.bookingJob?.client?.name || '—') },{ label: 'Reference', value: esc(detail.bookingJob?.referenceNo || '—') },{ label: 'Submitted', value: esc(formatDateTime(detail.submittedAt)) },{ label: 'Approved at', value: esc(formatDateTime(detail.approvedAt)) },{ label: 'Paid at', value: esc(formatDateTime(detail.paidAt)) },{ label: 'Latest activity', value: esc(detail.latestActivity?.action || '—') },{ label: 'Payment method', value: esc(detail.paymentMethod || '—') },{ label: 'Currency', value: esc(detail.currencyClaim || '—') }])}</div><div class="card"><div class="section-banner"><h2>Booking + payment check</h2><span class="muted">Current business view</span></div>${renderInfoGrid([{ label: 'Booking status', value: esc(detail.bookingJob?.bookingStatus || '—') },{ label: 'Approval status', value: esc(detail.bookingJob?.approvalStatus || '—') },{ label: 'Invoice number', value: esc(detail.invoiceNumber || '—') },{ label: 'Invoice date', value: esc(formatDate(detail.invoiceDate)) },{ label: 'Missing proof', value: esc(proofMissingDisplay) },{ label: 'Overpaid', value: esc(overpaidDisplay) },{ label: 'Severity', value: esc(detail.alertSummary?.highestSeverity || '—') },{ label: 'Open issues', value: esc(openAlertsDisplay) }])}${detail.remarks ? `<div class="section"><div class="label">Remarks</div><div class="value">${esc(detail.remarks)}</div></div>` : ''}</div></div></div><div class="three-col section"><div class="card soft"><div class="label">Risk flags</div><div class="metric">${esc(riskFlags.length)}</div><div class="sub">Signals that may need finance attention on this request.</div></div><div class="card soft"><div class="label">Open issues</div><div class="metric">${esc(openAlertsDisplay)}</div><div class="sub">Linked issues that may slow payment handling.</div></div><div class="card soft"><div class="label">Proof status</div><div class="metric">${esc(proofMissing ? 'Missing' : 'OK')}</div><div class="sub">Whether payment proof is already attached.</div></div></div>`;

  const operationalDataSection = hasOperationalData
    ? `<div class="section-grid section"><div class="card table-card"><h2>Request lines</h2><table><thead><tr><th>Type</th><th>Description</th><th>Qty</th><th>Unit</th><th>Amount</th><th>USD</th></tr></thead><tbody>${lineRows.join('') || '<tr><td colspan="6" class="muted">No lines yet</td></tr>'}</tbody></table><div class="sub">These line items show what is included in this payment request.</div></div><div class="two-up"><div class="card table-card"><h2>Invoices</h2><table><thead><tr><th>Invoice</th><th>Date</th><th>Vendor</th><th>Amount</th><th>Status</th></tr></thead><tbody>${invoiceRows.join('') || '<tr><td colspan="5" class="muted">No invoices yet</td></tr>'}</tbody></table></div><div class="card table-card"><h2>Attachments</h2><table><thead><tr><th>Type</th><th>File</th><th>Uploaded at</th><th>Uploaded by</th></tr></thead><tbody>${attachmentRows.join('') || '<tr><td colspan="4" class="muted">No attachments yet</td></tr>'}</tbody></table></div></div><div class="two-up"><div class="card table-card"><h2>Approval history</h2><table><thead><tr><th>Step</th><th>Action</th><th>Actor</th><th>At</th><th>Comment</th></tr></thead><tbody>${approvalRows.join('') || '<tr><td colspan="5" class="muted">No approval activity yet</td></tr>'}</tbody></table></div><div class="card table-card"><h2>Issues</h2><table><thead><tr><th>Severity</th><th>Title</th><th>Status</th><th>Detected at</th></tr></thead><tbody>${alertRows.join('') || '<tr><td colspan="4" class="muted">No issues</td></tr>'}</tbody></table></div></div></div>`
    : `<div class="card section"><h2>Payment details</h2><div class="muted">This request is still at an early stage: there are no line items, invoices, attachments, payments, approval activity, or issues yet. The best next step is usually to submit the draft, then add details as finance information arrives.</div></div>`;

  return [heroSection, renderActionForms(detail), renderProofGallery(detail), renderAuditPanel(detail), operationalDataSection].join('');
}

module.exports = {
  buildPaymentRequestDetailBody,
};
