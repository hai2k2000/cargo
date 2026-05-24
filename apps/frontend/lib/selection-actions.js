const { parseForm, redirect, fetchJson } = require('./http');

async function handleSelectionActions(req, res, pathname) {
  if (!(pathname === '/board/selection-action' && req.method === 'POST')) return false;

  const form = await parseForm(req);
  const selected = Array.isArray(form.selected) ? form.selected : form.selected ? [form.selected] : [];
  const parsedSelected = selected.map((item) => {
    try { return JSON.parse(item); } catch { return { raw: item }; }
  });
  const section = form.section || 'operations';
  const clientId = form.clientId || '';
  const view = form.view || 'ops-default';
  const q = form.q || '';
  const sort = form.sort || 'inspectionDate-desc';
  const status = form.status || '';
  const severity = form.severity || '';
  const alertType = form.alertType || '';
  const density = form.density || 'comfortable';
  const paymentStatus = form.paymentStatus || '';
  const columns = form.columns || '';
  const redirectBase = `/?section=${encodeURIComponent(section)}${clientId ? `&clientId=${encodeURIComponent(clientId)}` : ''}&view=${encodeURIComponent(view)}&q=${encodeURIComponent(q)}&sort=${encodeURIComponent(sort)}&status=${encodeURIComponent(status)}&severity=${encodeURIComponent(severity)}&alertType=${encodeURIComponent(alertType)}&density=${encodeURIComponent(density)}${paymentStatus ? `&paymentStatus=${encodeURIComponent(paymentStatus)}` : ''}${columns ? `&columns=${encodeURIComponent(columns)}` : ''}`;

  if (!selected.length) {
    redirect(res, `${redirectBase}&flash=${encodeURIComponent('Select at least one row first')}&type=error`);
    return true;
  }

  const action = form.selectionAction || 'focus-selected';
  if (action === 'open-alert-view') {
    redirect(res, `/?section=alerts${clientId ? `&clientId=${encodeURIComponent(clientId)}` : ''}&view=finance-exceptions&alertType=HIGH_FEE&status=OPEN&density=compact&show=po&show=client&show=reportStatus&show=check&show=amount`);
    return true;
  }
  if (action === 'open-minimal-view') {
    redirect(res, `/?section=operations${clientId ? `&clientId=${encodeURIComponent(clientId)}` : ''}&view=minimal&density=compact&show=po&show=client&show=check&show=amount`);
    return true;
  }

  if (['ack-selected-alerts', 'resolve-selected-alerts', 'dismiss-selected-alerts'].includes(action)) {
    try {
      const explicitAlertIds = parsedSelected.map((item) => item.alertId).filter(Boolean);
      let matchedAlertIds = explicitAlertIds;
      if (!matchedAlertIds.length) {
        const alertList = await fetchJson('/alerts?pageSize=100');
        matchedAlertIds = (alertList.data || [])
          .filter((alert) => parsedSelected.some((item) => item.requestId === alert.paymentRequestId || item.bookingId === alert.bookingJobId || item.raw === alert.id))
          .map((alert) => alert.id);
      }
      if (!matchedAlertIds.length) {
        redirect(res, `${redirectBase}&flash=${encodeURIComponent('No alerts matched selected rows')}&type=error`);
        return true;
      }
      const targetStatus = action === 'ack-selected-alerts' ? 'ACKNOWLEDGED' : action === 'dismiss-selected-alerts' ? 'DISMISSED' : 'RESOLVED';
      const result = await fetchJson('/alerts/bulk-actions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ alertIds: matchedAlertIds, status: targetStatus }),
      });
      const summary = result.data?.summary;
      redirect(res, `${redirectBase}&flash=${encodeURIComponent(`${targetStatus}: ${summary?.succeeded ?? 0} ok, ${summary?.failed ?? 0} failed`)}&type=success`);
      return true;
    } catch (err) {
      redirect(res, `${redirectBase}&flash=${encodeURIComponent(err.message)}&type=error`);
      return true;
    }
  }

  if (['coordinator-approve-selected', 'coordinator-reject-selected', 'finance-approve-selected', 'finance-reject-selected', 'mark-paid-selected'].includes(action)) {
    const requestTargets = parsedSelected.map((item) => item.requestId).filter(Boolean);
    if (!requestTargets.length) {
      redirect(res, `${redirectBase}&flash=${encodeURIComponent('Selected rows do not include payment requests')}&type=error`);
      return true;
    }
    const actionMap = {
      'coordinator-approve-selected': 'coordinator-approve',
      'coordinator-reject-selected': 'coordinator-reject',
      'finance-approve-selected': 'finance-approve',
      'finance-reject-selected': 'finance-reject',
      'mark-paid-selected': 'mark-paid',
    };
    const payloadBuilder = (selectionAction) => {
      if (selectionAction === 'coordinator-reject-selected' || selectionAction === 'finance-reject-selected') return { reason: form.selectionNote || 'Bulk reject from board' };
      if (selectionAction === 'finance-approve-selected') return { approvedAmount: 0 };
      if (selectionAction === 'mark-paid-selected') return { approvedAmount: 0, paidAt: new Date().toISOString(), notes: form.selectionNote || 'Bulk mark paid from board' };
      return {};
    };
    const results = [];
    for (const requestId of requestTargets) {
      try {
        const detail = await fetchJson(`/payment-requests/${requestId}`);
        const basePayload = payloadBuilder(action);
        if (action === 'finance-approve-selected') basePayload.approvedAmount = Number(detail.data?.totalRequestedAmount || 0);
        if (action === 'mark-paid-selected') {
          basePayload.approvedAmount = Number(detail.data?.totalApprovedAmount || detail.data?.totalRequestedAmount || 0);
          basePayload.transactionReference = `bulk-${Date.now()}`;
        }
        await fetchJson(`/payment-requests/${requestId}/actions/${actionMap[action]}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(basePayload),
        });
        results.push({ ok: true, requestId });
      } catch (err) {
        results.push({ ok: false, requestId, error: err.message });
      }
    }
    const ok = results.filter((item) => item.ok).length;
    const failed = results.length - ok;
    redirect(res, `${redirectBase}&flash=${encodeURIComponent(`${action}: ${ok} ok, ${failed} failed`)}&type=${failed ? 'error' : 'success'}`);
    return true;
  }

  const focusTerms = parsedSelected.map((item) => item.requestId || item.bookingId || item.raw).filter(Boolean).join(' ');
  redirect(res, `/?section=operations${clientId ? `&clientId=${encodeURIComponent(clientId)}` : ''}&view=${encodeURIComponent(view)}&q=${encodeURIComponent(focusTerms)}&sort=${encodeURIComponent(sort)}&status=${encodeURIComponent(status)}&severity=${encodeURIComponent(severity)}&alertType=${encodeURIComponent(alertType)}&density=${encodeURIComponent(density)}${paymentStatus ? `&paymentStatus=${encodeURIComponent(paymentStatus)}` : ''}${columns ? `&columns=${encodeURIComponent(columns)}` : ''}&flash=${encodeURIComponent(`Focused ${selected.length} selected row(s)`)}&type=success`);
  return true;
}

module.exports = {
  handleSelectionActions,
};
