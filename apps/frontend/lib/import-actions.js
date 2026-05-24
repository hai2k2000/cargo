const { fetchJsonWithUser, parseForm, redirect } = require('./http');
const { getCurrentUserId } = require('./request-context');

async function handleImportActions(req, res, pathname) {
  const validateMatch = pathname.match(/^\/imports\/batches\/([^/]+)\/validate$/);
  if (validateMatch && req.method === 'POST') {
    const batchId = validateMatch[1];
    const form = await parseForm(req);
    const returnTo = form.returnTo || '/?section=operations&page=imports';

    try {
      await fetchJsonWithUser(`/import-batches/${batchId}/actions/validate`, getCurrentUserId(req), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent('Import batch validated')}`);
    } catch (error) {
      redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent(error.message || 'Failed to validate import batch')}&type=error`);
    }
    return true;
  }

  const commitMatch = pathname.match(/^\/imports\/batches\/([^/]+)\/commit$/);
  if (commitMatch && req.method === 'POST') {
    const batchId = commitMatch[1];
    const form = await parseForm(req);
    const returnTo = form.returnTo || '/?section=operations&page=imports';

    try {
      await fetchJsonWithUser(`/import-batches/${batchId}/actions/commit`, getCurrentUserId(req), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent('Import batch committed')}`);
    } catch (error) {
      redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent(error.message || 'Failed to commit import batch')}&type=error`);
    }
    return true;
  }

  return false;
}

module.exports = {
  handleImportActions,
};
