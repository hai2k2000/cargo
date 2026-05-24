const { fetchJsonWithUser, parseForm, redirect } = require('./http');
const { getCurrentUserId } = require('./request-context');

async function handlePermissionActions(req, res, pathname) {
  const currentUserId = getCurrentUserId(req);

  if (pathname === '/internal/permissions/role' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJsonWithUser(`/users/${encodeURIComponent(form.userId)}/permission-role`, currentUserId, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ permissionRole: form.permissionRole || null }),
      });
      redirect(res, `/internal/permissions?userId=${encodeURIComponent(form.userId)}&flash=${encodeURIComponent('Permission role updated')}`);
    } catch (err) {
      redirect(res, `/internal/permissions?userId=${encodeURIComponent(form.userId)}&flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
  }

  if (pathname === '/internal/permissions/grants/upsert' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJsonWithUser(`/users/${encodeURIComponent(form.userId)}/permission-grants`, currentUserId, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ permission: form.permission, granted: String(form.granted) !== 'false', note: form.note || null }),
      });
      redirect(res, `/internal/permissions?userId=${encodeURIComponent(form.userId)}&flash=${encodeURIComponent('Permission grant saved')}`);
    } catch (err) {
      redirect(res, `/internal/permissions?userId=${encodeURIComponent(form.userId)}&flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
  }

  if (pathname === '/internal/permissions/grants/delete' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJsonWithUser(`/users/${encodeURIComponent(form.userId)}/permission-grants?permission=${encodeURIComponent(form.permission)}`, currentUserId, {
        method: 'DELETE',
      });
      redirect(res, `/internal/permissions?userId=${encodeURIComponent(form.userId)}&flash=${encodeURIComponent('Permission grant removed')}`);
    } catch (err) {
      redirect(res, `/internal/permissions?userId=${encodeURIComponent(form.userId)}&flash=${encodeURIComponent(err.message)}&type=error`);
    }
    return true;
  }

  return false;
}

module.exports = { handlePermissionActions };
