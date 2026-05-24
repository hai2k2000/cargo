const { parseForm, redirect, fetchJson } = require('./http');

async function handlePaymentActions(req, res, pathname) {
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
      await fetchJson(`/payment-requests/${paymentRequestId}/actions/${action}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      redirect(res, `/payment-requests/${paymentRequestId}?flash=${encodeURIComponent(`${action} OK`)}&type=success`);
    } catch (err) {
      redirect(res, `/payment-requests/${paymentRequestId}?flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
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
      await fetchJson(`/payment-requests/${paymentRequestId}/queue-attach-proof`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      redirect(res, `/payment-requests/${paymentRequestId}?flash=${encodeURIComponent('Proof attached')}&type=success`);
    } catch (err) {
      redirect(res, `/payment-requests/${paymentRequestId}?flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
  }

  return false;
}

module.exports = {
  handlePaymentActions,
};
