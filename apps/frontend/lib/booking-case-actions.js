const { parseForm, redirect, fetchJson } = require('./http');
const { execBundlePaymentItems } = require('./runtime');

async function handleBookingCaseActions(req, res, pathname) {
  const bookingCaseActionMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/actions\/([^/]+)$/);
  if (bookingCaseActionMatch && req.method === 'POST') {
    const form = await parseForm(req);
    const bookingJobId = bookingCaseActionMatch[1];
    const action = bookingCaseActionMatch[2];
    try {
      await fetchJson(`/booking-jobs/${bookingJobId}/actions/${action}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: form.reason || null }),
      });
      redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(`${action} OK`)}&type=success`);
    } catch (err) {
      redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
  }

  const bookingUpdateMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/update$/);
  if (bookingUpdateMatch && req.method === 'POST') {
    const form = await parseForm(req);
    const bookingJobId = bookingUpdateMatch[1];
    try {
      await fetchJson(`/booking-jobs/${bookingJobId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          supplierName: form.supplierName,
          partnerId: form.partnerId || null,
          locationId: form.locationId || null,
          sourceChannel: form.sourceChannel,
          externalRequestRef: form.externalRequestRef,
          country: form.country,
          city: form.city,
          remarks: form.remarks,
          coordinatorUserId: form.coordinatorUserId,
          leadInspectorId: form.leadInspectorId,
          raPtOwnerUserId: form.raPtOwnerUserId,
          currentOwnerUserId: form.currentOwnerUserId,
          chatApp: form.chatApp,
          chatGroupRef: form.chatGroupRef,
          inspectionDateLast: form.inspectionDateLast || null,
          lastCheckInAt: form.lastCheckInAt || null,
          nextAction: form.nextAction,
        }),
      });
      redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Case updated')}&type=success`);
    } catch (err) {
      redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
  }

  const bookingParticipantCreateMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/participants\/create$/);
  if (bookingParticipantCreateMatch && req.method === 'POST') {
    const form = await parseForm(req);
    const bookingJobId = bookingParticipantCreateMatch[1];
    try {
      await fetchJson(`/booking-jobs/${bookingJobId}/participants`, {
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
    return true;
  }

  const caseParticipantUpdateMatch = pathname.match(/^\/case-participants\/([^/]+)\/update$/);
  if (caseParticipantUpdateMatch && req.method === 'POST') {
    const form = await parseForm(req);
    const participantId = caseParticipantUpdateMatch[1];
    const bookingJobId = form.bookingJobId;
    try {
      await fetchJson(`/case-participants/${participantId}`, {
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
    return true;
  }

  const bookingWorkItemCreateMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/work-items\/create$/);
  if (bookingWorkItemCreateMatch && req.method === 'POST') {
    const form = await parseForm(req);
    const bookingJobId = bookingWorkItemCreateMatch[1];
    try {
      await fetchJson(`/booking-jobs/${bookingJobId}/work-items`, {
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
    return true;
  }

  const caseWorkItemUpdateMatch = pathname.match(/^\/case-work-items\/([^/]+)\/update$/);
  if (caseWorkItemUpdateMatch && req.method === 'POST') {
    const form = await parseForm(req);
    const workItemId = caseWorkItemUpdateMatch[1];
    const bookingJobId = form.bookingJobId;
    try {
      await fetchJson(`/case-work-items/${workItemId}`, {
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
    return true;
  }

  const paymentItemUpdateMatch = pathname.match(/^\/payment-items\/([^/]+)\/update$/);
  if (paymentItemUpdateMatch && req.method === 'POST') {
    const form = await parseForm(req);
    const paymentItemId = paymentItemUpdateMatch[1];
    const bookingJobId = form.bookingJobId;
    try {
      await fetchJson(`/payment-items/${paymentItemId}`, {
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
    return true;
  }

  const bookingPaymentBundleMatch = pathname.match(/^\/booking-jobs\/([^/]+)\/payment-items\/bundle$/);
  if (bookingPaymentBundleMatch && req.method === 'POST') {
    const bookingJobId = bookingPaymentBundleMatch[1];
    try {
      await execBundlePaymentItems();
      redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent('Payment items bundled into requests')}&type=success`);
    } catch (err) {
      redirect(res, `/booking-jobs/${bookingJobId}?flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
  }

  return false;
}

module.exports = {
  handleBookingCaseActions,
};
