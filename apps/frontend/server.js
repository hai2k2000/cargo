const fs = require('fs');
const path = require('path');
const http = require('http');
const { fetchJsonWithUser, redirect } = require('./lib/http');
const { getCurrentUserId, hasCurrentUserId, setCurrentUserCookie } = require('./lib/request-context');
const { esc, formatMoney, formatDate, formatDateTime, renderInfoGrid, renderListTable } = require('./lib/utils');
const { handleFormActions } = require('./lib/form-actions');
const { handleSelectionActions } = require('./lib/selection-actions');
const { handleDetailPages, handleImportTemplateCreate } = require('./lib/page-handlers');
const { handleHomePage } = require('./lib/home-page-handler');

const port = Number(process.env.PORT || 3100);
const xlsxBrowserBundlePath = path.resolve(__dirname, '../../node_modules/xlsx/dist/xlsx.full.min.js');

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 10 * 1024 * 1024) {
        reject(new Error('JSON payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function withUser(req, path, options = {}) {
  return fetchJsonWithUser(path, getCurrentUserId(req), options);
}

function renderQueueCard(title, stats, amountLabel) {
  return `<div class="card">
    <div class="label">${esc(title)}</div>
    <div class="metric">${esc(stats.total ?? 0)}</div>
    ${amountLabel ? `<div class="sub">${esc(amountLabel)}: ${esc(stats.totalRequestedAmount ?? stats.totalApprovedAmount ?? stats.totalCostUsd ?? stats.exposureUsd ?? 0)}</div>` : ''}
    ${stats.highestPriorityScore !== undefined ? `<div class="sub">Priority: ${esc(stats.highestPriorityScore)}</div>` : ''}
  </div>`;
}

function renderInboxRow(row) {
  const decisionNote = row.latestDecisionSummary?.note || '—';
  const topAlert = row.alertSummary?.topOpenAlert?.title || '—';
  const actions = (row.availableActions || []).map((action) => `<span class="pill">${esc(action.label)}</span>`).join(' ');
  const openPath = row.cta?.openPaymentRequestPath || `/payment-requests/${row.id}`;
  return `<tr>
    <td><a href="${esc(openPath)}">${esc(row.requestNo)}</a></td>
    <td>${esc(row.queue)}</td>
    <td>${esc(row.requestStatus)}</td>
    <td>${esc(row.bookingJob?.bookingNumber || '—')}</td>
    <td>${esc(row.priority?.level || 'low')} (${esc(row.priority?.score || 0)})</td>
    <td>${esc(topAlert)}</td>
    <td>${esc(decisionNote)}</td>
    <td>${actions || '—'}</td>
  </tr>`;
}

function renderRiskRow(row) {
  const href = row.id ? `/payment-requests/${row.id}` : '#';
  return `<tr>
    <td><a href="${esc(href)}">${esc(row.requestNo)}</a></td>
    <td>${esc(row.requestStatus)}</td>
    <td>${esc(row.riskScore)}</td>
    <td>${esc(row.hasMissingProof ? 'YES' : 'NO')}</td>
    <td>${esc(row.isOverpaid ? 'YES' : 'NO')}</td>
    <td>${esc(row.latestDecisionSummary?.note || '—')}</td>
  </tr>`;
}

function renderProofGallery(detail) {
  const proofAttachments = (detail.attachments || []).filter((item) => item.attachmentType === 'PAYMENT_PROOF');
  return `<div class="card section">
    <h2>Proof viewer</h2>
    <div class="muted">Focused slice: make payment proof obvious before richer media UI exists.</div>
    ${proofAttachments.length ? `<div class="proof-grid section-tight">${proofAttachments.map((item) => `
      <a class="proof-card" href="${esc(item.fileUrl)}" target="_blank" rel="noreferrer">
        <div class="label">${esc(item.attachmentType)}</div>
        <div class="proof-title">${esc(item.fileName)}</div>
        <div class="sub">Uploaded: ${esc(formatDateTime(item.uploadedAt || item.createdAt))}</div>
        <div class="sub">By: ${esc(item.uploadedByUser?.fullName || '—')}</div>
      </a>
    `).join('')}</div>` : '<div class="muted section-tight">No payment proof attached yet.</div>'}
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
      <h2>Audit snapshot</h2>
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
  const requestedAmount = Number(detail.totalRequestedAmount ?? 0);
  const approvedAmount = Number(detail.totalApprovedAmount ?? requestedAmount);
  const disbursedAmount = Number(detail.reconciliationSummary?.totalDisbursedAmount ?? 0);
  const remainingPayable = Number(detail.reconciliationSummary?.remainingPayableAmount ?? approvedAmount);
  const suggestedPaidAmount = remainingPayable > 0 ? remainingPayable : approvedAmount;
  const suggestedPaidAt = new Date().toISOString().slice(0, 16);
  const bookingLink = detail.bookingJobId ? `<a href="/booking-jobs/${esc(detail.bookingJobId)}">Open booking</a>` : '<span class="muted">No booking deep link</span>';
  const alertLink = detail.alertSummary?.topOpenAlert?.id ? `<a href="/alerts/${esc(detail.alertSummary.topOpenAlert.id)}">Open top alert</a>` : '<span class="muted">No open alert</span>';

  return `<div class="grid action-grid section">
    <div class="card">
      <h2>Workflow actions</h2>
      <div class="muted">Polished for the live approval flow: prefilled amounts, payment hints, and reject reasons.</div>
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
              <div class="muted">${esc(action.nextStatus ? `Next: ${action.nextStatus}` : 'Workflow action')}</div>
            </div>
            <span class="pill">${esc(action.action)}</span>
          </div>
          ${['coordinator-reject', 'finance-reject'].includes(action.action) ? '<textarea name="reason" placeholder="Reason / note" required></textarea>' : ''}
          ${action.action === 'finance-approve' ? `<div class="muted">Suggested = requested total. Adjust if finance approves a different amount.</div>
          <input name="approvedAmount" type="number" step="0.01" min="0" placeholder="Approved amount" value="${esc(requestedAmount)}" required />` : ''}
          ${action.action === 'mark-paid' ? `<div class="muted">Suggested = remaining payable. Use this when the request is being settled now.</div>
          <input name="approvedAmount" type="number" step="0.01" min="0" placeholder="Approved amount (optional)" value="${esc(suggestedPaidAmount)}" />
          <input name="paidAt" type="datetime-local" value="${esc(suggestedPaidAt)}" />
          <input name="transactionReference" placeholder="Transaction reference" />
          <textarea name="notes" placeholder="Payment note"></textarea>` : ''}
          <button type="submit">${esc(action.label)}</button>
        </form>
      `).join('') : '<div class="muted">No enabled workflow actions in current state.</div>'}
    </div>

    <div class="card">
      <h2>Attach payment proof</h2>
      <div class="muted">Use this after disbursement exists. If no row is selected, the latest disbursement is used automatically.</div>
      <div class="hint-grid section-tight">
        <div><div class="label">Request status</div><div class="value">${esc(detail.requestStatus || '—')}</div></div>
        <div><div class="label">Missing proof</div><div class="value">${esc(detail.reconciliationFlags?.missingProof ? 'YES' : 'NO')}</div></div>
      </div>
      <form method="POST" action="/payment-requests/${encodeURIComponent(detail.id)}/queue-attach-proof" class="action-form">
        <input name="fileName" placeholder="File name" required />
        <input name="fileUrl" placeholder="File URL" required />
        <input name="mimeType" placeholder="MIME type (optional)" />
        <textarea name="notes" placeholder="Proof note (optional)"></textarea>
        <select name="paymentDisbursementId">
          <option value="">Latest disbursement</option>
          ${disbursementOptions}
        </select>
        <button type="submit">Attach proof</button>
      </form>
    </div>
  </div>`;
}

function renderAlertMonitoringRow(row) {
  const entityLink = row.paymentRequest?.id
    ? `<a href="/payment-requests/${esc(row.paymentRequest.id)}">${esc(row.paymentRequest.requestNo || row.paymentRequest.id)}</a>`
    : row.bookingJob?.id
      ? `<a href="/booking-jobs/${esc(row.bookingJob.id)}">${esc(row.bookingJob.bookingNumber || row.bookingJob.id)}</a>`
      : '—';
  return `<tr>
    <td><a href="/alerts/${esc(row.id)}">${esc(row.title || row.id)}</a></td>
    <td>${esc(row.severity || '—')} · ${esc(row.priority?.level || 'low')} (${esc(row.priority?.score ?? 0)})</td>
    <td>${esc(row.status || '—')}</td>
    <td>${esc(row.alertType || '—')}</td>
    <td>${entityLink}</td>
    <td>${esc(formatDateTime(row.detectedAt))}</td>
    <td>${esc(row.detectedBy || '—')}</td>
  </tr>`;
}

function renderAlertTypeCard(title, value, href) {
  return `<a class="card plain-link" href="${esc(href)}">
    <div class="label">${esc(title)}</div>
    <div class="metric">${esc(value ?? 0)}</div>
  </a>`;
}

const { renderHomePage, renderPaymentRequestDetailPage, renderBookingDetailPage, renderAlertDetailPage, renderErrorPage } = require('./lib/renderers');

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = url.pathname;

  try {
    if (!hasCurrentUserId(req) && process.env.DEFAULT_USER_ID) {
      setCurrentUserCookie(res, process.env.DEFAULT_USER_ID);
    }

    if (pathname === '/assets/vendor/xlsx.full.min.js' && req.method === 'GET') {
      const content = fs.readFileSync(xlsxBrowserBundlePath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      res.end(content);
      return;
    }

    if (pathname === '/imports/template/create-async' && req.method === 'POST') {
      try {
        const body = await parseJsonBody(req);
        const currentUserId = getCurrentUserId(req);
        const createdBatch = await fetchJsonWithUser('/import-batches', currentUserId, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateKey: body.templateKey,
            sourceType: 'MANUAL_BULK',
            fileName: body.fileName || null,
            targetStage: body.targetStage || null,
            rows: Array.isArray(body.rows) ? body.rows : [],
          }),
        });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, data: createdBatch?.data || null }));
      } catch (error) {
        res.writeHead(error.status || 400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: { message: error.message || 'Failed to create import batch' } }));
      }
      return;
    }

    if (pathname === '/session/select-user' && req.method === 'POST') {
      const body = [];
      req.on('data', (c) => body.push(c));
      await new Promise((resolve, reject) => { req.on('end', resolve); req.on('error', reject); });
      const form = new URLSearchParams(Buffer.concat(body).toString());
      const userId = form.get('userId') || '';
      const returnTo = form.get('returnTo') || '/';
      setCurrentUserCookie(res, userId);
      res.writeHead(302, { Location: returnTo });
      res.end();
      return;
    }

    if (pathname === '/internal/security-report/reset' && req.method === 'POST') {
      try {
        await withUser(req, '/meta/permission-security-report', { method: 'POST' });
        redirect(res, '/internal/security-report?flash=' + encodeURIComponent('Security diagnostics counters reset') + '&type=success');
      } catch (err) {
        redirect(res, '/internal/security-report?flash=' + encodeURIComponent(err.message) + '&type=error');
      }
      return;
    }

    const actionHandled = await handleFormActions(req, res, pathname);
    if (actionHandled) return;

    const importTemplateHandled = await handleImportTemplateCreate(req, res, pathname);
    if (importTemplateHandled) return;

    const homeHandled = await handleHomePage(req, res, url, pathname);
    if (homeHandled) return;

    const selectionHandled = await handleSelectionActions(req, res, pathname);
    if (selectionHandled) return;

    if (pathname === '/board/new-case/create' && req.method === 'POST') {
      const form = await parseForm(req);
      const query = new URLSearchParams({ panel: 'new-case' });
      ['clientId','referenceNo','country','city','inspectionDateLast','remarks'].forEach((field) => {
        if (form[field]) query.set(field, form[field]);
      });
      try {
        await withUser(req, '/booking-jobs', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            clientId: form.clientId,
            referenceNo: form.referenceNo || undefined,
            country: form.country || undefined,
            city: form.city || undefined,
            inspectionDateLast: form.inspectionDateLast || undefined,
            remarks: form.remarks || undefined,
          }),
        });
        redirect(res, `/?flash=${encodeURIComponent('Case created')}&type=success`);
      } catch (err) {
        const details = err.details || {};
        const field = Object.keys(details.errors || {})[0] || 'clientId';
        const message = details.errors?.[field]?.[0] || err.message;
        query.set('errorField', field);
        query.set('errorMessage', message);
        redirect(res, `/?${query.toString()}`);
      }
      return;
    }

    if (pathname === '/board/inline-update' && req.method === 'POST') {
      const form = await parseForm(req);
      const bookingJobId = form.bookingJobId;
      const field = form.field;
      const returnTo = form.returnTo || '/';
      const allowedFields = new Set(['coordinatorUserId','raPtOwnerUserId','currentOwnerUserId','leadInspectorId','inspectionDateLast','findingStatus','poStatus','containerStatus','country','city','remarks']);
      if (!allowedFields.has(field)) {
        redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent('Inline field not allowed')}&type=error`);
        return;
      }
      try {
        await withUser(req, `/booking-jobs/${bookingJobId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ [field]: form.value || null }),
        });
        redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent('Board updated')}&type=success`);
      } catch (err) {
        redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    if (pathname === '/board/custom-field/update' && req.method === 'POST') {
      const form = await parseForm(req);
      const bookingJobId = form.bookingJobId;
      const columnKey = form.columnKey;
      const returnTo = form.returnTo || '/';
      try {
        await withUser(req, `/booking-jobs/${bookingJobId}/custom-fields/${columnKey}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ value: form.value || null }),
        });
        redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent(`Updated ${columnKey}`)}&type=success`);
      } catch (err) {
        redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    if (pathname === '/board/columns/archive' && req.method === 'POST') {
      const form = await parseForm(req);
      const columnKey = form.columnKey;
      try {
        await withUser(req, `/board-columns/${columnKey}`, { method: 'DELETE' });
        redirect(res, `/?flash=${encodeURIComponent(`Column archived: ${columnKey}`)}&type=success`);
      } catch (err) {
        redirect(res, `/?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    if (pathname === '/board/columns/update' && req.method === 'POST') {
      const form = await parseForm(req);
      const columnKey = form.columnKey;
      const query = new URLSearchParams({ panel: 'edit-column', editColumnKey: columnKey });
      ['scope','name','description','key','allowedMimeFamily','maxFiles','personSource','optionsText'].forEach((field) => {
        if (form[field]) query.set(field === 'name' ? 'columnName' : field === 'description' ? 'columnDescription' : field, form[field]);
      });
      query.set('defaultVisibility', form.defaultVisibility === 'on' ? 'true' : 'false');
      query.set('filterable', form.filterable === 'on' ? 'true' : 'false');
      query.set('sortable', form.sortable === 'on' ? 'true' : 'false');
      query.set('hiddenByDefault', form.hiddenByDefault === 'on' ? 'true' : 'false');
      const clientIds = Array.isArray(form.clientIds) ? form.clientIds : form.clientIds ? [form.clientIds] : [];
      const requestTypes = Array.isArray(form.requestTypes) ? form.requestTypes : form.requestTypes ? [form.requestTypes] : [];
      clientIds.forEach((value) => query.append('clientIds', value));
      requestTypes.forEach((value) => query.append('requestTypes', value));
      try {
        await withUser(req, `/board-columns/${columnKey}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            boardType: 'OPERATIONS',
            name: form.name,
            description: form.description || null,
            scope: form.scope,
            appliesTo: { clientIds, requestTypes },
            settings: {
              ...(form.allowedMimeFamily ? { allowedMimeFamily: form.allowedMimeFamily } : {}),
              ...(form.maxFiles ? { maxFiles: Number(form.maxFiles) } : {}),
              ...(form.personSource ? { personSource: form.personSource } : {}),
              ...(form.optionsText ? { options: String(form.optionsText).split(/\r?\n/).map((item) => item.trim()).filter(Boolean) } : {}),
            },
            behavior: {
              defaultVisibility: form.defaultVisibility === 'on',
              filterable: form.filterable === 'on',
              sortable: form.sortable === 'on',
              hiddenByDefault: form.hiddenByDefault === 'on',
            },
          }),
        });
        redirect(res, `/?flash=${encodeURIComponent(`Column updated: ${columnKey}`)}&type=success`);
      } catch (err) {
        const details = err.details || {};
        const field = Object.keys(details.errors || {})[0] || 'name';
        const message = details.errors?.[field]?.[0] || err.message;
        (details.warnings || []).forEach((warning) => query.append('warning', warning));
        query.set('errorField', field);
        query.set('errorMessage', message);
        redirect(res, `/?${query.toString()}`);
      }
      return;
    }

    if (pathname === '/board/columns/create' && req.method === 'POST') {
      const form = await parseForm(req);
      const query = new URLSearchParams({ panel: 'add-column' });
      if (form.type) query.set('columnType', form.type);
      if (form.scope) query.set('scope', form.scope);
      if (form.name) query.set('columnName', form.name);
      if (form.description) query.set('columnDescription', form.description);
      if (form.key) query.set('columnKey', form.key);
      if (form.allowedMimeFamily) query.set('allowedMimeFamily', form.allowedMimeFamily);
      if (form.maxFiles) query.set('maxFiles', form.maxFiles);
      if (form.personSource) query.set('personSource', form.personSource);
      if (form.optionsText) query.set('optionsText', form.optionsText);
      query.set('defaultVisibility', form.defaultVisibility === 'on' ? 'true' : 'false');
      query.set('filterable', form.filterable === 'on' ? 'true' : 'false');
      query.set('sortable', form.sortable === 'on' ? 'true' : 'false');
      query.set('hiddenByDefault', form.hiddenByDefault === 'on' ? 'true' : 'false');
      const clientIds = Array.isArray(form.clientIds) ? form.clientIds : form.clientIds ? [form.clientIds] : [];
      const requestTypes = Array.isArray(form.requestTypes) ? form.requestTypes : form.requestTypes ? [form.requestTypes] : [];
      clientIds.forEach((value) => query.append('clientIds', value));
      requestTypes.forEach((value) => query.append('requestTypes', value));
      try {
        const payload = {
          boardType: 'OPERATIONS',
          name: form.name,
          description: form.description || null,
          key: form.key || undefined,
          type: form.type,
          scope: form.scope,
          appliesTo: {
            clientIds,
            requestTypes,
          },
          settings: {
            ...(form.allowedMimeFamily ? { allowedMimeFamily: form.allowedMimeFamily } : {}),
            ...(form.maxFiles ? { maxFiles: Number(form.maxFiles) } : {}),
            ...(form.personSource ? { personSource: form.personSource } : {}),
            ...(form.optionsText ? { options: String(form.optionsText).split(/\r?\n/).map((item) => item.trim()).filter(Boolean) } : {}),
          },
          behavior: {
            defaultVisibility: form.defaultVisibility === 'on',
            filterable: form.filterable === 'on',
            sortable: form.sortable === 'on',
            hiddenByDefault: form.hiddenByDefault === 'on',
          },
        };
        const result = await withUser(req, '/board-columns', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const created = result.data;
        redirect(res, `/?flash=${encodeURIComponent(`Column created: ${created.label}`)}&type=success`);
      } catch (err) {
        const details = err.details || {};
        const field = Object.keys(details.errors || {})[0] || 'name';
        const message = details.errors?.[field]?.[0] || err.message;
        (details.warnings || []).forEach((warning) => query.append('warning', warning));
        query.set('errorField', field);
        query.set('errorMessage', message);
        redirect(res, `/?${query.toString()}`);
      }
      return;
    }


    const paymentItemUpdateMatch = pathname.match(/^\/payment-items\/([^/]+)\/update$/);
    if (paymentItemUpdateMatch && req.method === 'POST') {
      const form = await parseForm(req);
      const paymentItemId = paymentItemUpdateMatch[1];
      const bookingJobId = form.bookingJobId;
      try {
        await withUser(req, `/payment-items/${paymentItemId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            payeeUserId: form.payeeUserId || null,
            payeeInspectorId: form.payeeInspectorId || null,
            role: form.role || undefined,
            notes: form.notes || null,
          }),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Payment item payee updated')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const bookingPaymentBundleMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/payment-items\/bundle$/);
    if (bookingPaymentBundleMatch && req.method === 'POST') {
      const bookingJobId = bookingPaymentBundleMatch[1];
      try {
        await execBundlePaymentItems(bookingJobId);
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Payment items bundled into requests')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const bookingWorkItemCreateMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/work-items\/create$/);
    if (bookingWorkItemCreateMatch && req.method === 'POST') {
      const form = await parseForm(req);
      const bookingJobId = bookingWorkItemCreateMatch[1];
      try {
        await withUser(req, `/booking-jobs/${bookingJobId}/work-items`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            caseParticipantId: form.caseParticipantId || null,
            taskType: form.taskType,
            taskLabel: form.taskLabel,
            status: form.status,
            quantity: form.quantity || null,
            unit: form.unit || null,
            notes: form.notes || null,
          }),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Work item added')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const caseWorkItemUpdateMatch = pathname.match(/^\/case-work-items\/([^/]+)\/update$/);
    if (caseWorkItemUpdateMatch && req.method === 'POST') {
      const form = await parseForm(req);
      const workItemId = caseWorkItemUpdateMatch[1];
      const bookingJobId = form.bookingJobId;
      try {
        await withUser(req, `/case-work-items/${workItemId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            taskType: form.taskType,
            taskLabel: form.taskLabel,
            status: form.status,
            quantity: form.quantity || null,
            unit: form.unit || null,
            notes: form.notes || null,
            caseParticipantId: form.caseParticipantId || null,
          }),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Work item updated')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const bookingParticipantCreateMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/participants\/create$/);
    if (bookingParticipantCreateMatch && req.method === 'POST') {
      const form = await parseForm(req);
      const bookingJobId = bookingParticipantCreateMatch[1];
      try {
        await withUser(req, `/booking-jobs/${bookingJobId}/participants`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            participantType: form.participantType,
            role: form.role,
            userId: form.userId || null,
            inspectorId: form.inspectorId || null,
            isPrimary: form.isPrimary === 'on',
            notes: form.notes || null,
          }),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Participant added')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const caseParticipantUpdateMatch = pathname.match(/^\/case-participants\/([^/]+)\/update$/);
    if (caseParticipantUpdateMatch && req.method === 'POST') {
      const form = await parseForm(req);
      const participantId = caseParticipantUpdateMatch[1];
      const bookingJobId = form.bookingJobId;
      try {
        await withUser(req, `/case-participants/${participantId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            role: form.role,
            status: form.status,
            isPrimary: form.isPrimary === 'on',
            notes: form.notes || null,
          }),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Participant updated')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const bookingCaseActionMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/actions\/([^/]+)$/);
    if (bookingCaseActionMatch && req.method === 'POST') {
      const form = await parseForm(req);
      const bookingJobId = bookingCaseActionMatch[1];
      const action = bookingCaseActionMatch[2];
      try {
        await withUser(req, `/booking-jobs/${bookingJobId}/actions/${action}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ reason: form.reason || null }),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(`${action} OK`)}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const bookingUpdateMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/update$/);
    if (bookingUpdateMatch && req.method === 'POST') {
      const form = await parseForm(req);
      const bookingJobId = bookingUpdateMatch[1];
      const body = {
        supplierName: form.supplierName,
        sourceChannel: form.sourceChannel,
        externalRequestRef: form.externalRequestRef,
        country: form.country,
        city: form.city,
        remarks: form.remarks,
        leadInspectorId: form.leadInspectorId,
        raPtOwnerUserId: form.raPtOwnerUserId,
        currentOwnerUserId: form.currentOwnerUserId,
        chatApp: form.chatApp,
        chatGroupRef: form.chatGroupRef,
        inspectionDateLast: form.inspectionDateLast || null,
        lastCheckInAt: form.lastCheckInAt || null,
        nextAction: form.nextAction,
      };
      try {
        await withUser(req, `/booking-jobs/${bookingJobId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Case updated')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    if (pathname === '/alerts/bulk-update' && req.method === 'POST') {
      const form = await parseForm(req);
      const alertIds = Array.isArray(form.alertIds) ? form.alertIds : form.alertIds ? [form.alertIds] : [];
      const returnQuery = form.returnQuery ? String(form.returnQuery) : '';
      const locationBase = `/${returnQuery ? `?${returnQuery}&` : '?'}`;
      if (!form.status || alertIds.length === 0) {
        redirect(res, `${locationBase}flash=${encodeURIComponent('Pick at least one alert and one target status')}&type=error`);
        return;
      }
      try {
        const result = await withUser(req, '/alerts/bulk-actions', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ alertIds, status: form.status }),
        });
        const summary = result.data?.summary;
        redirect(res, `${locationBase}flash=${encodeURIComponent(`Bulk update done: ${summary?.succeeded ?? 0} ok, ${summary?.failed ?? 0} failed`) }&type=success`);
      } catch (err) {
        redirect(res, `${locationBase}flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const alertStatusMatch = pathname.match(/^\/alerts\/([^/]+)\/status$/);
    if (alertStatusMatch && req.method === 'POST') {
      const alertId = alertStatusMatch[1];
      const form = await parseForm(req);
      try {
        await withUser(req, `/alerts/${alertId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ status: form.status }),
        });
        redirect(res, `/alerts/${alertId}?flash=${encodeURIComponent('Alert status updated')}&type=success`);
      } catch (err) {
        redirect(res, `/alerts/${alertId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const paymentActionMatch = pathname.match(/^\/payment-requests\/([^/]+)\/actions\/([^/]+)$/);
    if (paymentActionMatch && req.method === 'POST') {
      const paymentRequestId = paymentActionMatch[1];
      const action = paymentActionMatch[2];
      const form = await parseForm(req);
      const payload = {};
      if (form.reason) payload.reason = form.reason;
      if (form.notes) payload.notes = form.notes;
      if (form.transactionReference) payload.transactionReference = form.transactionReference;
      if (form.approvedAmount !== undefined && form.approvedAmount !== '') payload.approvedAmount = Number(form.approvedAmount);
      if (form.paidAt) payload.paidAt = new Date(form.paidAt).toISOString();
      try {
        await withUser(req, `/payment-requests/${paymentRequestId}/actions/${action}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        redirect(res, `/payment-requests/${paymentRequestId}?flash=${encodeURIComponent(`${action} OK`)}&type=success`);
      } catch (err) {
        redirect(res, `/payment-requests/${paymentRequestId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const attachProofMatch = pathname.match(/^\/payment-requests\/([^/]+)\/queue-attach-proof$/);
    if (attachProofMatch && req.method === 'POST') {
      const paymentRequestId = attachProofMatch[1];
      const form = await parseForm(req);
      const payload = {
        fileName: form.fileName,
        fileUrl: form.fileUrl,
        mimeType: form.mimeType || undefined,
        notes: form.notes || undefined,
      };
      if (form.paymentDisbursementId) payload.paymentDisbursementId = form.paymentDisbursementId;
      try {
        await withUser(req, `/payment-requests/${paymentRequestId}/queue-attach-proof`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        redirect(res, `/payment-requests/${paymentRequestId}?flash=${encodeURIComponent('Proof attached')}&type=success`);
      } catch (err) {
        redirect(res, `/payment-requests/${paymentRequestId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const createParticipantMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/participants\/create$/);
    if (createParticipantMatch && req.method === 'POST') {
      const bookingJobId = createParticipantMatch[1];
      const form = await parseForm(req);
      const payload = {
        participantType: form.participantType,
        role: form.role,
        isPrimary: form.isPrimary === 'on',
        notes: form.notes || undefined,
      };
      if (form.userId) payload.userId = form.userId;
      if (form.inspectorId) payload.inspectorId = form.inspectorId;
      try {
        await withUser(req, `/booking-jobs/${bookingJobId}/participants`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Participant added')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const updateParticipantMatch = pathname.match(/^\/case-participants\/([^/]+)\/update$/);
    if (updateParticipantMatch && req.method === 'POST') {
      const participantId = updateParticipantMatch[1];
      const form = await parseForm(req);
      const bookingJobId = form.bookingJobId;
      const payload = {
        role: form.role,
        status: form.status,
        isPrimary: form.isPrimary === 'on',
        notes: form.notes || undefined,
      };
      try {
        await withUser(req, `/case-participants/${participantId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Participant updated')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const createWorkItemMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/work-items\/create$/);
    if (createWorkItemMatch && req.method === 'POST') {
      const bookingJobId = createWorkItemMatch[1];
      const form = await parseForm(req);
      const payload = {
        taskType: form.taskType,
        taskLabel: form.taskLabel,
        status: form.status,
        quantity: form.quantity === '' ? undefined : Number(form.quantity),
        unit: form.unit || undefined,
        notes: form.notes || undefined,
        caseParticipantId: form.caseParticipantId || undefined,
      };
      try {
        await withUser(req, `/booking-jobs/${bookingJobId}/work-items`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Work item added')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const updateWorkItemMatch = pathname.match(/^\/case-work-items\/([^/]+)\/update$/);
    if (updateWorkItemMatch && req.method === 'POST') {
      const workItemId = updateWorkItemMatch[1];
      const form = await parseForm(req);
      const bookingJobId = form.bookingJobId;
      const payload = {
        taskType: form.taskType,
        taskLabel: form.taskLabel,
        status: form.status,
        quantity: form.quantity === '' ? undefined : Number(form.quantity),
        unit: form.unit || undefined,
        notes: form.notes || undefined,
        caseParticipantId: form.caseParticipantId || null,
      };
      try {
        await withUser(req, `/case-work-items/${workItemId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Work item updated')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const updatePaymentItemMatch = pathname.match(/^\/payment-items\/([^/]+)\/update$/);
    if (updatePaymentItemMatch && req.method === 'POST') {
      const paymentItemId = updatePaymentItemMatch[1];
      const form = await parseForm(req);
      const bookingJobId = form.bookingJobId;
      const payload = {
        role: form.role || undefined,
        payeeUserId: form.payeeUserId || null,
        payeeInspectorId: form.payeeInspectorId || null,
        notes: form.notes || undefined,
      };
      try {
        await withUser(req, `/payment-items/${paymentItemId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Payment item updated')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const bundlePaymentItemsMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/payment-items\/bundle$/);
    if (bundlePaymentItemsMatch && req.method === 'POST') {
      const bookingJobId = bundlePaymentItemsMatch[1];
      try {
        await execBundlePaymentItems();
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Payment items bundled')}&type=success`);
      } catch (err) {
        redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
      }
      return;
    }

    const detailHandled = await handleDetailPages(req, res, url, pathname);
    if (detailHandled) return;

    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderErrorPage(`Route not found: ${pathname}`, 404));
  } catch (err) {
    if (res.headersSent || res.writableEnded) {
      console.error('cargo-frontend unhandled error after response sent:', err);
      return;
    }
    const missingUserContext = /Missing user context\. Authenticate or supply x-user-id\./i.test(String(err && err.message || ''));
    if (missingUserContext) {
      res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderErrorPage('Operator context is not initialized on this runtime. Set DEFAULT_USER_ID for cargo-frontend/cargo-backend or select an operator via cargo_user_id session cookie.', 503));
      return;
    }
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderErrorPage(`Frontend load failed: ${err.message}`, 500));
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`cargo-frontend listening on http://127.0.0.1:${port}`);
});
