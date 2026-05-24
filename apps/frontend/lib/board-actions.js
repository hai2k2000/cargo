const { parseForm, redirect, fetchJson, fetchJsonWithUser } = require('./http');
const { getCurrentUserId } = require('./request-context');

function buildFlashUrl(base, message, type = 'success') {
  return `${base}${base.includes('?') ? '&' : '?'}flash=${encodeURIComponent(message)}&type=${encodeURIComponent(type)}`;
}

async function handleBoardActions(req, res, pathname) {
  if (pathname === '/workspace-menu/save' && req.method === 'POST') {
    const form = await parseForm(req);
    const groupIds = Array.isArray(form.groupIds) ? form.groupIds : form.groupIds ? [form.groupIds] : [];
    const groupLabels = Array.isArray(form.groupLabels) ? form.groupLabels : form.groupLabels ? [form.groupLabels] : [];
    const groupColors = Array.isArray(form.groupColors) ? form.groupColors : form.groupColors ? [form.groupColors] : [];
    const deleteGroupIds = new Set(Array.isArray(form.deleteGroupIds) ? form.deleteGroupIds : form.deleteGroupIds ? [form.deleteGroupIds] : []);
    let groups = groupIds.map((id, index) => ({
      id,
      label: groupLabels[index] || `Workspace ${index + 1}`,
      color: groupColors[index] || null,
      clientIds: (() => {
        const raw = form[`groupClients:${id}`];
        return Array.isArray(raw) ? raw : raw ? [raw] : [];
      })(),
    })).filter((group) => group.label && group.clientIds.length && !deleteGroupIds.has(group.id));

    const move = form.workspaceMove || '';
    if (move) {
      const [moveId, direction] = String(move).split(':');
      const idx = groups.findIndex((group) => group.id === moveId);
      const swapIdx = direction === 'up' ? idx - 1 : direction === 'down' ? idx + 1 : idx;
      if (idx !== -1 && swapIdx >= 0 && swapIdx < groups.length) {
        const next = [...groups];
        [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
        groups = next;
      }
      const query = new URLSearchParams({ section: 'operations', panel: 'workspace-admin', flash: 'Workspace order updated', type: 'success' });
      groups.forEach((group) => query.append('groupIds', group.id));
      groups.forEach((group) => query.append('groupLabels', group.label));
      groups.forEach((group) => query.append('groupColors', group.color || ''));
      redirect(res, `/?${query.toString()}`);
      return true;
    }

    if (form.newGroupLabel) {
      groups.push({
        id: `group-${Date.now()}`,
        label: form.newGroupLabel,
        color: form.newGroupColor || null,
        clientIds: Array.isArray(form.newGroupClients) ? form.newGroupClients : form.newGroupClients ? [form.newGroupClients] : [],
      });
    }

    try {
      await fetchJson('/workspace-menu', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ groups }),
      });
      redirect(res, buildFlashUrl('/?section=operations&panel=workspace-admin', 'Workspace menu saved'));
    } catch (err) {
      redirect(res, buildFlashUrl('/?section=operations&panel=workspace-admin', err.message, 'error'));
    }
    return true;
  }
  if (pathname === '/board/new-case/create' && req.method === 'POST') {
    const form = await parseForm(req);
    const query = new URLSearchParams({ panel: 'new-case' });
    ['clientId','partnerId','locationId','supplierName','poNumber','referenceNo','shipmentType','findingStatus','poStatus','containerStatus','bookingDate','cargoReadyDate','country','city','containerLoadingDate','etdAt','inspectionDateLast','canInspectWithoutLots','requestCertificates','certificateRequested','certificateReceived','certificateVerified','documentCategory','lotsText','documentsText','tlcText','pspiText','formattedDataText','invoiceNumber','sealNumber','otDuration','reportCaptured','remarks','leadInspectorId','coordinatorUserId','raPtOwnerUserId','currentOwnerUserId'].forEach((field) => {
      if (form[field]) query.set(field, form[field]);
    });
    try {
      await fetchJson('/booking-jobs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientId: form.clientId,
          partnerId: form.partnerId || undefined,
          locationId: form.locationId || undefined,
          supplierName: form.supplierName || undefined,
          poNumber: form.poNumber || undefined,
          referenceNo: form.referenceNo || undefined,
          shipmentType: form.shipmentType || undefined,
          findingStatus: form.findingStatus || undefined,
          poStatus: form.poStatus || undefined,
          containerStatus: form.containerStatus || undefined,
          bookingDate: form.bookingDate || undefined,
          cargoReadyDate: form.cargoReadyDate || undefined,
          country: form.country || undefined,
          city: form.city || undefined,
          containerLoadingDate: form.containerLoadingDate || undefined,
          etdAt: form.etdAt || undefined,
          inspectionDateLast: form.inspectionDateLast || undefined,
          canInspectWithoutLots: form.canInspectWithoutLots === 'on',
          requestCertificates: form.requestCertificates === 'on',
          certificateRequested: form.certificateRequested === 'on',
          certificateReceived: form.certificateReceived === 'on',
          certificateVerified: form.certificateVerified === 'on',
          documentCategory: form.documentCategory || undefined,
          lotsText: form.lotsText || undefined,
          documentsText: form.documentsText || undefined,
          tlcText: form.tlcText || undefined,
          pspiText: form.pspiText || undefined,
          formattedDataText: form.formattedDataText || undefined,
          invoiceNumber: form.invoiceNumber || undefined,
          sealNumber: form.sealNumber || undefined,
          otDuration: form.otDuration || undefined,
          reportCaptured: form.reportCaptured === 'on',
          remarks: form.remarks || undefined,
          leadInspectorId: form.leadInspectorId || undefined,
          coordinatorUserId: form.coordinatorUserId || undefined,
          raPtOwnerUserId: form.raPtOwnerUserId || undefined,
          currentOwnerUserId: form.currentOwnerUserId || undefined,
        }),
      });
      redirect(res, '/?flash=Case%20created&type=success');
    } catch (err) {
      const details = err.details || {};
      const field = Object.keys(details.errors || {})[0] || 'clientId';
      const message = details.errors?.[field]?.[0] || err.message;
      query.set('errorField', field);
      query.set('errorMessage', message);
      redirect(res, `/?${query.toString()}`);
    }
    return true;
  }

  if (pathname === '/booking-documents/create' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson('/booking-documents', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          bookingJobId: form.bookingJobId,
          category: form.category || undefined,
          label: form.label,
          status: form.status || undefined,
          notes: form.notes || undefined,
          fileUrl: form.fileUrl || undefined,
          isCertificate: form.isCertificate === 'on',
        }),
      });
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, 'Document created'));
    } catch (err) {
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/booking-documents/update' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/booking-documents/${encodeURIComponent(form.documentId)}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          category: form.category || undefined,
          label: form.label || undefined,
          status: form.status || undefined,
          notes: form.notes || undefined,
          fileUrl: form.fileUrl || undefined,
          isCertificate: form.isCertificate === 'on',
        }),
      });
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, 'Document updated'));
    } catch (err) {
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/booking-documents/delete' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/booking-documents/${encodeURIComponent(form.documentId)}`, {
        method: 'DELETE',
      });
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, 'Document deleted'));
    } catch (err) {
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/booking-report-assets/create' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson('/booking-report-assets', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          bookingJobId: form.bookingJobId,
          label: form.label,
          fileUrl: form.fileUrl || undefined,
          notes: form.notes || undefined,
          lotRef: form.lotRef || undefined,
          containerRef: form.containerRef || undefined,
        }),
      });
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, 'Report asset created'));
    } catch (err) {
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/booking-report-assets/update' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/booking-report-assets/${encodeURIComponent(form.assetId)}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          label: form.label || undefined,
          fileUrl: form.fileUrl || undefined,
          notes: form.notes || undefined,
          lotRef: form.lotRef || undefined,
          containerRef: form.containerRef || undefined,
        }),
      });
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, 'Report asset updated'));
    } catch (err) {
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/booking-report-assets/delete' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/booking-report-assets/${encodeURIComponent(form.assetId)}`, { method: 'DELETE' });
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, 'Report asset deleted'));
    } catch (err) {
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/booking-certificates/update' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}/actions/${encodeURIComponent(form.action)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: form.reason || undefined }),
      });
      const flashByAction = {
        'request-certificate': 'Certificate requested',
        'mark-certificate-received': 'Certificate marked received',
        'mark-certificate-verified': 'Certificate marked verified',
      };
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, flashByAction[form.action] || 'Certificate workflow updated'));
    } catch (err) {
      redirect(res, buildFlashUrl(`/booking-jobs/${encodeURIComponent(form.bookingJobId)}`, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client/create' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      const created = await fetchJson('/clients', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          code: form.code || undefined,
          name: form.name,
          country: form.country || undefined,
          contactName: form.contactName || undefined,
          contactEmail: form.contactEmail || undefined,
          contactPhone: form.contactPhone || undefined,
          status: form.status || 'ACTIVE',
        }),
      });
      const target = (() => {
        const base = form.returnTo || '/?section=operations&panel=clients-admin';
        if (!created?.data?.id) return base;
        const url = new URL(base, 'http://127.0.0.1');
        url.searchParams.set('clientId', created.data.id);
        return `${url.pathname}${url.search}`;
      })();
      redirect(res, buildFlashUrl(target, 'Client created'));
    } catch (err) {
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client-partner/create' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson('/client-partners', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientId: form.clientId,
          partnerType: form.partnerType || 'SUPPLIER',
          companyName: form.companyName,
          contactPerson: form.contactPerson || undefined,
          phone: form.phone || undefined,
          email: form.email || undefined,
          address: form.address || undefined,
          country: form.country || undefined,
          city: form.city || undefined,
          notes: form.notes || undefined,
          status: form.status || 'ACTIVE',
        }),
      });
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, 'Partner created'));
    } catch (err) {
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client-location/create' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson('/client-locations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientId: form.clientId,
          partnerId: form.partnerId || null,
          locationType: form.locationType || 'FACTORY',
          locationName: form.locationName,
          personInCharge: form.personInCharge || undefined,
          phone: form.phone || undefined,
          email: form.email || undefined,
          address: form.address || undefined,
          country: form.country || undefined,
          city: form.city || undefined,
          notes: form.notes || undefined,
          status: form.status || 'ACTIVE',
        }),
      });
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, 'Location created'));
    } catch (err) {
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/inspector/create' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson('/inspectors', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          code: form.code || undefined,
          fullName: form.fullName,
          inspectorType: form.inspectorType || 'INSPECTOR',
          country: form.country || undefined,
          city: form.city || undefined,
          email: form.email || undefined,
          phone: form.phone || undefined,
          status: form.status || 'ACTIVE',
          availabilityStatus: form.availabilityStatus || undefined,
        }),
      });
      const target = form.returnTo || '/?section=operations&panel=inspectors-admin';
      redirect(res, buildFlashUrl(target, 'Inspector created'));
    } catch (err) {
      const target = form.returnTo || '/?section=operations&panel=inspectors-admin';
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/contacts/update' && req.method === 'POST') {
    const form = await parseForm(req);
    const currentUserId = getCurrentUserId(req);
    const returnTo = form.returnTo || '/?section=operations&page=contacts';
    try {
      await fetchJsonWithUser(`/client-partners/${encodeURIComponent(form.id)}`, currentUserId, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          companyName: form.companyName || undefined,
          partnerType: form.partnerType || undefined,
          phone: form.phone || undefined,
          contactPerson: form.contactPerson || undefined,
          email: form.email || undefined,
          country: form.country || undefined,
          notes: form.notes || undefined,
        }),
      });
      redirect(res, buildFlashUrl(returnTo, 'Contact updated'));
    } catch (err) {
      redirect(res, buildFlashUrl(returnTo, err.message || 'Failed to update contact', 'error'));
    }
    return true;
  }

  if (pathname === '/locations/update' && req.method === 'POST') {
    const form = await parseForm(req);
    const currentUserId = getCurrentUserId(req);
    const returnTo = form.returnTo || '/?section=operations&page=locations';
    try {
      await fetchJsonWithUser(`/client-locations/${encodeURIComponent(form.id)}`, currentUserId, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          locationName: form.locationName || undefined,
          locationType: form.locationType || undefined,
          personInCharge: form.personInCharge || undefined,
          phone: form.phone || undefined,
          email: form.email || undefined,
          country: form.country || undefined,
          city: form.city || undefined,
          address: form.address || undefined,
          code: form.code || undefined,
          notes: form.notes || undefined,
        }),
      });
      redirect(res, buildFlashUrl(returnTo, 'Location updated'));
    } catch (err) {
      redirect(res, buildFlashUrl(returnTo, err.message || 'Failed to update location', 'error'));
    }
    return true;
  }

  if (pathname === '/users/update' && req.method === 'POST') {
    const form = await parseForm(req);
    const currentUserId = getCurrentUserId(req);
    const successTarget = form.returnTo || `/?section=operations&page=users&userId=${encodeURIComponent(form.userId || '')}`;
    const editTarget = form.editReturnTo || `/?section=operations&page=users&userId=${encodeURIComponent(form.userId || '')}&userMode=edit`;
    try {
      await fetchJsonWithUser(`/users/${encodeURIComponent(form.userId)}`, currentUserId, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName ?? undefined,
          email: form.email ?? undefined,
          phone: form.phone ?? undefined,
          title: form.title ?? undefined,
          role: form.role ?? undefined,
          status: form.status || 'ACTIVE',
          permissionRole: Object.prototype.hasOwnProperty.call(form, 'permissionRole') ? (form.permissionRole || null) : undefined,
        }),
      });
      redirect(res, buildFlashUrl(successTarget, 'User updated'));
    } catch (err) {
      const details = err.payload?.error?.details || {};
      const fieldErrors = details.errors || {};
      const firstField = Object.keys(fieldErrors)[0] || '';
      const firstMessage = firstField ? fieldErrors[firstField]?.[0] : '';
      const query = new URLSearchParams();
      query.set('flash', firstMessage || err.message || 'Failed to update user');
      query.set('type', 'error');
      ['fullName', 'email', 'phone', 'title', 'role', 'status', 'permissionRole'].forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(form, field)) query.set(field, form[field] || '');
      });
      Object.entries(fieldErrors).forEach(([field, messages]) => {
        if (!Array.isArray(messages) || !messages.length) return;
        query.set(`error_${field}`, messages[0]);
      });
      if (firstField) query.set('errorField', firstField);
      redirect(res, `${editTarget}${editTarget.includes('?') ? '&' : '?'}${query.toString()}`);
    }
    return true;
  }

  if (pathname === '/board/inline-update' && req.method === 'POST') {
    const wantsJson = (req.headers.accept || '').includes('application/json') || req.headers['x-requested-with'] === 'fetch';
    const form = await parseForm(req);
    const currentUserId = getCurrentUserId(req);
    const returnTo = form.returnTo || '/?section=operations';
    const field = String(form.field || '').trim();
    const bookingJobId = String(form.bookingJobId || '').trim();
    const rawValue = Object.prototype.hasOwnProperty.call(form, 'value') ? form.value : undefined;
    const normalizedValue = rawValue === '' ? null : rawValue;

    const payloadByField = {
      coordinatorUserId: { coordinatorUserId: normalizedValue },
      raPtOwnerUserId: { raPtOwnerUserId: normalizedValue },
      currentOwnerUserId: { currentOwnerUserId: normalizedValue },
      leadInspectorId: { leadInspectorId: normalizedValue },
      findingStatus: { findingStatus: normalizedValue },
      poStatus: { poStatus: normalizedValue },
      containerStatus: { containerStatus: normalizedValue },
      country: { country: normalizedValue },
      city: { city: normalizedValue },
      inspectionDateLast: { inspectionDateLast: normalizedValue },
      remarks: { remarks: normalizedValue },
      nextAction: { nextAction: normalizedValue },
      supplierName: { supplierName: normalizedValue },
      partnerId: {
        partnerId: normalizedValue,
        ...(normalizedValue ? {} : { locationId: null }),
      },
      locationId: { locationId: normalizedValue },
    };

    if (!bookingJobId || !payloadByField[field]) {
      if (wantsJson) {
        res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Inline update target is invalid' }));
        return true;
      }
      redirect(res, buildFlashUrl(returnTo, 'Inline update target is invalid', 'error'));
      return true;
    }

    try {
      await fetchJsonWithUser(`/booking-jobs/${encodeURIComponent(bookingJobId)}`, currentUserId, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payloadByField[field]),
      });
      if (wantsJson) {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, message: 'Board updated', field, bookingJobId, value: normalizedValue }));
        return true;
      }
      redirect(res, buildFlashUrl(returnTo, 'Board updated'));
    } catch (err) {
      if (wantsJson) {
        res.writeHead(err.status || 500, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err.message || 'Inline update failed', field, bookingJobId }));
        return true;
      }
      redirect(res, buildFlashUrl(returnTo, err.message || 'Inline update failed', 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client/update' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/clients/${form.clientId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          code: form.code || undefined,
          name: form.name,
          country: form.country || undefined,
          contactName: form.contactName || undefined,
          contactEmail: form.contactEmail || undefined,
          contactPhone: form.contactPhone || undefined,
          status: form.status || 'ACTIVE',
        }),
      });
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, 'Client updated'));
    } catch (err) {
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client/archive' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/clients/${form.clientId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'INACTIVE' }),
      });
      redirect(res, buildFlashUrl('/?section=operations&panel=clients-admin', 'Client archived'));
    } catch (err) {
      redirect(res, buildFlashUrl('/?section=operations&panel=clients-admin', err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client-partner/update' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/client-partners/${form.partnerId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientId: form.clientId,
          partnerType: form.partnerType || 'SUPPLIER',
          companyName: form.companyName,
          contactPerson: form.contactPerson || undefined,
          phone: form.phone || undefined,
          email: form.email || undefined,
          address: form.address || undefined,
          country: form.country || undefined,
          city: form.city || undefined,
          notes: form.notes || undefined,
          status: form.status || 'ACTIVE',
        }),
      });
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, 'Partner updated'));
    } catch (err) {
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client-location/update' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/client-locations/${form.locationId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientId: form.clientId,
          partnerId: form.partnerId || null,
          locationType: form.locationType || 'FACTORY',
          locationName: form.locationName,
          personInCharge: form.personInCharge || undefined,
          phone: form.phone || undefined,
          email: form.email || undefined,
          address: form.address || undefined,
          country: form.country || undefined,
          city: form.city || undefined,
          notes: form.notes || undefined,
          status: form.status || 'ACTIVE',
        }),
      });
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, 'Location updated'));
    } catch (err) {
      const target = form.returnTo || '/?section=operations&panel=clients-admin';
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client-customer-field/create' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/clients/${form.clientId}/customer-field-definitions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          fieldKey: form.fieldKey,
          label: form.label,
          dataType: form.dataType || 'TEXT',
          isRequired: form.isRequired === 'on',
          isActive: form.isActive !== 'off',
          orderIndex: form.orderIndex || 0,
          placeholder: form.placeholder || null,
          helpText: form.helpText || null,
          aliases: form.aliases || '',
        }),
      });
      const target = form.returnTo || `/clients/${encodeURIComponent(form.clientId)}`;
      redirect(res, buildFlashUrl(target, 'Customer field added'));
    } catch (err) {
      const target = form.returnTo || `/clients/${encodeURIComponent(form.clientId)}`;
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client-customer-field/update' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/clients/${form.clientId}/customer-field-definitions/${form.fieldId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          fieldKey: form.fieldKey,
          label: form.label,
          dataType: form.dataType || 'TEXT',
          isRequired: form.isRequired === 'on',
          isActive: form.isActive === 'on',
          orderIndex: form.orderIndex || 0,
          placeholder: form.placeholder || null,
          helpText: form.helpText || null,
          aliases: form.aliases || '',
        }),
      });
      const target = form.returnTo || `/clients/${encodeURIComponent(form.clientId)}`;
      redirect(res, buildFlashUrl(target, 'Customer field updated'));
    } catch (err) {
      const target = form.returnTo || `/clients/${encodeURIComponent(form.clientId)}`;
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/client-customer-field/toggle-active' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      const nextActive = form.isActive === 'on' ? false : true;
      await fetchJson(`/clients/${form.clientId}/customer-field-definitions/${form.fieldId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const target = form.returnTo || `/clients/${encodeURIComponent(form.clientId)}`;
      redirect(res, buildFlashUrl(target, nextActive ? 'Customer field reactivated' : 'Customer field archived'));
    } catch (err) {
      const target = form.returnTo || `/clients/${encodeURIComponent(form.clientId)}`;
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/inspector/update' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/inspectors/${form.inspectorId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          code: form.code || undefined,
          fullName: form.fullName,
          inspectorType: form.inspectorType || 'INSPECTOR',
          country: form.country || undefined,
          city: form.city || undefined,
          email: form.email || undefined,
          phone: form.phone || undefined,
          status: form.status || 'ACTIVE',
          availabilityStatus: form.availabilityStatus || undefined,
        }),
      });
      const target = form.returnTo || '/?section=operations&panel=inspectors-admin';
      redirect(res, buildFlashUrl(target, 'Inspector updated'));
    } catch (err) {
      const target = form.returnTo || '/?section=operations&panel=inspectors-admin';
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/master-data/inspector/archive' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/inspectors/${form.inspectorId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'INACTIVE', availabilityStatus: 'UNAVAILABLE' }),
      });
      const target = form.returnTo || '/?section=operations&panel=inspectors-admin';
      redirect(res, buildFlashUrl(target, 'Inspector archived'));
    } catch (err) {
      const target = form.returnTo || '/?section=operations&panel=inspectors-admin';
      redirect(res, buildFlashUrl(target, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/board/custom-field/update' && req.method === 'POST') {
    const form = await parseForm(req);
    const returnTo = form.returnTo || '/';
    try {
      await fetchJson(`/booking-jobs/${form.bookingJobId}/custom-fields/${form.columnKey}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ value: form.value || null }),
      });
      redirect(res, buildFlashUrl(returnTo, `Updated ${form.columnKey}`));
    } catch (err) {
      redirect(res, buildFlashUrl(returnTo, err.message, 'error'));
    }
    return true;
  }

  if (pathname === '/board/columns/archive' && req.method === 'POST') {
    const form = await parseForm(req);
    try {
      await fetchJson(`/board-columns/${form.columnKey}`, { method: 'DELETE' });
      redirect(res, buildFlashUrl('/', `Column archived: ${form.columnKey}`));
    } catch (err) {
      redirect(res, buildFlashUrl('/', err.message, 'error'));
    }
    return true;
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
      await fetchJson(`/board-columns/${columnKey}`, {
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
      redirect(res, buildFlashUrl('/', `Column updated: ${columnKey}`));
    } catch (err) {
      const details = err.details || {};
      const field = Object.keys(details.errors || {})[0] || 'name';
      const message = details.errors?.[field]?.[0] || err.message;
      (details.warnings || []).forEach((warning) => query.append('warning', warning));
      query.set('errorField', field);
      query.set('errorMessage', message);
      redirect(res, `/?${query.toString()}`);
    }
    return true;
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
      const result = await fetchJson('/board-columns', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          boardType: 'OPERATIONS',
          name: form.name,
          description: form.description || null,
          key: form.key || undefined,
          type: form.type,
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
      redirect(res, buildFlashUrl('/', `Column created: ${result.data.label}`));
    } catch (err) {
      const details = err.details || {};
      const field = Object.keys(details.errors || {})[0] || 'name';
      const message = details.errors?.[field]?.[0] || err.message;
      (details.warnings || []).forEach((warning) => query.append('warning', warning));
      query.set('errorField', field);
      query.set('errorMessage', message);
      redirect(res, `/?${query.toString()}`);
    }
    return true;
  }

  return false;
}

module.exports = {
  handleBoardActions,
  buildFlashUrl,
};
