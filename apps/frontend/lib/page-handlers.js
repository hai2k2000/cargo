const { fetchJson, fetchJsonWithUser, parseForm, redirect } = require('./http');
const { renderPaymentRequestDetailPage, renderBookingDetailPage, renderClientDetailPage, renderInspectorDetailPage, renderSecurityReportPage, renderPermissionAdminPage, renderAlertDetailPage } = require('./renderers');
const { getCurrentUserId } = require('./request-context');
const { renderImportsManagementPage } = require('./master-data-pages');

function getFlash(url) {
  return url.searchParams.get('flash')
    ? { message: url.searchParams.get('flash'), type: url.searchParams.get('type') || 'success' }
    : null;
}

async function handleDetailPages(req, res, url, pathname) {
  if (pathname === '/clients') {
    const target = new URL('/?section=operations&page=clients', 'http://127.0.0.1');
    for (const [key, value] of url.searchParams.entries()) target.searchParams.append(key, value);
    res.writeHead(302, { Location: `${target.pathname}${target.search}` });
    res.end();
    return true;
  }

  if (pathname === '/inspectors') {
    const target = new URL('/?section=operations&page=inspectors', 'http://127.0.0.1');
    for (const [key, value] of url.searchParams.entries()) target.searchParams.append(key, value);
    res.writeHead(302, { Location: `${target.pathname}${target.search}` });
    res.end();
    return true;
  }

  if (pathname === '/users') {
    const target = new URL('/?section=operations&page=users', 'http://127.0.0.1');
    for (const [key, value] of url.searchParams.entries()) target.searchParams.append(key, value);
    res.writeHead(302, { Location: `${target.pathname}${target.search}` });
    res.end();
    return true;
  }

  if (pathname === '/internal/security-report') {
    const minutes = (url.searchParams.get('minutes') || '').trim();
    const report = await fetchJsonWithUser(`/meta/permission-security-report${minutes ? `?minutes=${encodeURIComponent(minutes)}` : ''}`, getCurrentUserId(req));
    const flash = getFlash(url);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderSecurityReportPage(report, flash));
    return true;
  }

  if (pathname === '/internal/permissions') {
    const currentUserId = getCurrentUserId(req);
    const selectedUserId = url.searchParams.get('userId') || '';
    const search = (url.searchParams.get('q') || '').trim();
    const users = await fetchJsonWithUser(`/users?pageSize=500${search ? `&search=${encodeURIComponent(search)}` : ''}`, currentUserId).catch(() => ({ data: [] }));
    const selectedUser = selectedUserId ? await fetchJsonWithUser(`/users/${selectedUserId}/permissions`, currentUserId).catch(() => null) : null;
    const flash = getFlash(url);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderPermissionAdminPage({ users: users.data || [], selectedUser: selectedUser?.data || selectedUser || null, filters: { q: search } }, flash));
    return true;
  }

  const inspectorMatch = pathname.match(/^\/inspectors\/([^/]+)$/);
  if (inspectorMatch) {
    const inspectorId = inspectorMatch[1];
    const [detail, bookings] = await Promise.all([
      fetchJson(`/inspectors/${inspectorId}`),
      fetchJson('/booking-jobs?pageSize=200').catch(() => ({ data: [] })),
    ]);
    const flash = getFlash(url);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    const inspectorBookings = (bookings.data || []).filter((row) => row.leadInspector?.id === inspectorId);
    const activity = inspectorBookings.flatMap((row) => ([
      row.updatedAt ? { label: `Case updated · ${row.bookingNumber || row.id}`, at: row.updatedAt, meta: [row.client?.name, row.partner?.companyName || row.supplierName, row.location?.locationName, row.caseStage].filter(Boolean).join(' · '), bookingId: row.id } : null,
      row.inspectionDateLast ? { label: `Inspection scheduled · ${row.bookingNumber || row.id}`, at: row.inspectionDateLast, meta: [row.client?.name, row.location?.locationName].filter(Boolean).join(' · '), bookingId: row.id } : null,
      row.lastCheckInAt ? { label: `Check-in recorded · ${row.bookingNumber || row.id}`, at: row.lastCheckInAt, meta: row.nextAction || row.caseSubstatus || '', bookingId: row.id } : null,
    ].filter(Boolean))).sort((a, b) => new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime()).slice(0, 12);
    res.end(renderInspectorDetailPage(detail, flash, {
      bookings: inspectorBookings,
      activity,
    }));
    return true;
  }

  const userMatch = pathname.match(/^\/users\/([^/]+)$/);
  if (userMatch) {
    const target = new URL('/?section=operations&page=users', 'http://127.0.0.1');
    target.searchParams.set('userId', userMatch[1]);
    for (const [key, value] of url.searchParams.entries()) target.searchParams.append(key, value);
    res.writeHead(302, { Location: `${target.pathname}${target.search}` });
    res.end();
    return true;
  }

  const userEditMatch = pathname.match(/^\/users\/([^/]+)\/edit$/);
  if (userEditMatch) {
    const target = new URL('/?section=operations&page=users', 'http://127.0.0.1');
    target.searchParams.set('userId', userEditMatch[1]);
    target.searchParams.set('userMode', 'edit');
    for (const [key, value] of url.searchParams.entries()) target.searchParams.append(key, value);
    res.writeHead(302, { Location: `${target.pathname}${target.search}` });
    res.end();
    return true;
  }

  const clientMatch = pathname.match(/^\/clients\/([^/]+)$/);
  if (clientMatch) {
    const clientId = clientMatch[1];
    const [detail, partners, locations, bookings, activity, customerFieldDefinitions] = await Promise.all([
      fetchJson(`/clients/${clientId}`),
      fetchJson(`/client-partners?clientId=${encodeURIComponent(clientId)}&pageSize=200`).catch(() => ({ data: [] })),
      fetchJson(`/client-locations?clientId=${encodeURIComponent(clientId)}&pageSize=200`).catch(() => ({ data: [] })),
      fetchJson(`/booking-jobs?pageSize=200`).catch(() => ({ data: [] })),
      fetchJson(`/clients/${clientId}/activity`).catch(() => ({ data: [] })),
      fetchJson(`/clients/${clientId}/customer-field-definitions`).catch(() => ({ data: [] })),
    ]);
    const flash = getFlash(url);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    const clientBookings = (bookings.data || []).filter((row) => row.client?.id === clientId);
    res.end(renderClientDetailPage(detail, flash, {
      partners: partners.data || [],
      locations: locations.data || [],
      bookings: clientBookings,
      activity: activity.data || [],
      customerFieldDefinitions: customerFieldDefinitions.data || detail.data?.customerFieldDefinitions || [],
    }));
    return true;
  }

  const bookingJobMatch = pathname.match(/^\/booking-jobs\/([^/]+)$/);
  if (bookingJobMatch) {
    const bookingJobId = bookingJobMatch[1];
    const [detail, users, inspectors, clientPartners, clientLocations, participants, workItems, paymentItems, allBookings] = await Promise.all([
      fetchJson(`/booking-jobs/${bookingJobId}`),
      fetchJson('/users?pageSize=100').catch(() => ({ data: [] })),
      fetchJson('/inspectors?pageSize=100').catch(() => ({ data: [] })),
      fetchJson('/client-partners?pageSize=300').catch(() => ({ data: [] })),
      fetchJson('/client-locations?pageSize=300').catch(() => ({ data: [] })),
      fetchJson(`/booking-jobs/${bookingJobId}/participants`).catch(() => ({ data: [] })),
      fetchJson(`/booking-jobs/${bookingJobId}/work-items`).catch(() => ({ data: [] })),
      fetchJson(`/booking-jobs/${bookingJobId}/payment-items`).catch(() => ({ data: [] })),
      fetchJson('/booking-jobs?pageSize=100').catch(() => ({ data: [] })),
    ]);
    const flash = getFlash(url);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderBookingDetailPage(detail, flash, {
      users: users.data || [],
      inspectors: inspectors.data || [],
      clientPartners: clientPartners.data || [],
      clientLocations: clientLocations.data || [],
      participants: participants.data || [],
      workItems: workItems.data || [],
      paymentItems: paymentItems.data || [],
      allBookings: allBookings.data || [],
    }));
    return true;
  }

  const alertMatch = pathname.match(/^\/alerts\/([^/]+)$/);
  if (alertMatch) {
    const detail = await fetchJson('/alerts', { method: 'GET' });
    const selected = { data: (detail.data || []).find((item) => item.id === alertMatch[1]) };
    if (!selected.data) throw new Error(`Alert not found: ${alertMatch[1]}`);
    const flash = getFlash(url);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderAlertDetailPage(selected, flash));
    return true;
  }

  const paymentRequestMatch = pathname.match(/^\/payment-requests\/([^/]+)$/);
  if (paymentRequestMatch) {
    const detail = await fetchJson(`/payment-requests/${paymentRequestMatch[1]}`);
    const flash = getFlash(url);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderPaymentRequestDetailPage(detail, flash));
    return true;
  }

  return false;
}

async function handleImportTemplateCreate(req, res) {
  if (req.method !== 'POST') return false;
  const form = await parseForm(req);
  const returnTo = form.returnTo || '/?section=operations&page=imports';
  const currentUserId = getCurrentUserId(req);

  try {
    const rows = JSON.parse(form.rowsJson || '[]');
    const createdBatch = await fetchJsonWithUser('/import-batches', currentUserId, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        templateKey: form.templateKey,
        sourceType: 'MANUAL_BULK',
        fileName: form.fileName || null,
        targetStage: form.targetStage || null,
        customerContextId: form.customerContextId || null,
        rows,
      }),
    });
    const batchId = createdBatch?.data?.id;
    const redirectTo = batchId
      ? `${returnTo}${returnTo.includes('?') ? '&' : '?'}batchId=${encodeURIComponent(batchId)}`
      : returnTo;
    redirect(res, `${redirectTo}${redirectTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent('Import preview batch created')}`);
  } catch (error) {
    redirect(res, `${returnTo}${returnTo.includes('?') ? '&' : '?'}flash=${encodeURIComponent(error.message || 'Failed to create import batch')}&type=error`);
  }
  return true;
}

module.exports = {
  handleDetailPages,
  handleImportTemplateCreate,
  renderImportsManagementPage,
};
