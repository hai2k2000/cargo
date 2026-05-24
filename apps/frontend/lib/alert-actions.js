const { parseForm, redirect, fetchJson } = require('./http');

async function handleAlertActions(req, res, pathname) {
  if (pathname === '/alerts/bulk-update' && req.method === 'POST') {
    const form = await parseForm(req);
    const alertIds = Array.isArray(form.alertIds) ? form.alertIds : form.alertIds ? [form.alertIds] : [];
    const returnQuery = form.returnQuery ? String(form.returnQuery) : '';
    const locationBase = `/${returnQuery ? `?${returnQuery}&` : '?'}`;
    if (!form.status || alertIds.length === 0) {
      redirect(res, `${locationBase}flash=${encodeURIComponent('Pick at least one alert and one target status')}&type=error`);
      return true;
    }
    try {
      const result = await fetchJson('/alerts/bulk-actions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ alertIds, status: form.status }),
      });
      const summary = result.data?.summary;
      redirect(res, `${locationBase}flash=${encodeURIComponent(`Bulk update done: ${summary?.succeeded ?? 0} ok, ${summary?.failed ?? 0} failed`)}&type=success`);
    } catch (err) {
      redirect(res, `${locationBase}flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
  }

  const alertStatusMatch = pathname.match(/^\/alerts\/([^/]+)\/status$/);
  if (alertStatusMatch && req.method === 'POST') {
    const alertId = alertStatusMatch[1];
    const form = await parseForm(req);
    try {
      await fetchJson(`/alerts/${alertId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: form.status }),
      });
      redirect(res, `/alerts/${alertId}?flash=${encodeURIComponent('Alert status updated')}&type=success`);
    } catch (err) {
      redirect(res, `/alerts/${alertId}?flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
  }

  return false;
}

module.exports = {
  handleAlertActions,
};
