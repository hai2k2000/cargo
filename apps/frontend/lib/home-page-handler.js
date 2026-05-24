const { fetchJsonWithUser } = require('./http');
const { renderHomePage, renderNewCasePage } = require('./renderers');
const { getCurrentUserId } = require('./request-context');
const { isRaPtTitleLike } = require('./utils');

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)),
  ]);
}

async function softFetch(path, fallback, { timeoutMs = 2500, label = path, userId = '' } = {}) {
  try {
    return await withTimeout(fetchJsonWithUser(path, userId), timeoutMs, label);
  } catch {
    return fallback;
  }
}

async function handleHomePage(req, res, url, pathname) {
  if (pathname !== '/') return false;

  const currentUserId = getCurrentUserId(req);
  const status = url.searchParams.get('status') || '';
  const severity = url.searchParams.get('severity') || '';
  const alertType = url.searchParams.get('alertType') || '';
  const entityType = url.searchParams.get('entityType') || '';
  const q = url.searchParams.get('q') || '';
  const sort = url.searchParams.get('sort') || 'inspectionDate-desc';
  const density = url.searchParams.get('density') || 'compact';
  const view = url.searchParams.get('view') || 'ops-default';
  const panel = url.searchParams.get('panel') || '';
  const page = url.searchParams.get('page') || '';
  const section = url.searchParams.get('section') || 'operations';
  const alertId = url.searchParams.get('alertId') || '';
  const paymentRequestId = url.searchParams.get('paymentRequestId') || '';
  const bookingId = url.searchParams.get('bookingId') || '';
  const paymentStatus = url.searchParams.get('paymentStatus') || '';
  const editColumnKey = url.searchParams.get('editColumnKey') || '';
  const newCasePanel = panel === 'new-case';
  const baseHiddenColumns = new Set((url.searchParams.get('columns') || '').split(',').map((value) => value.trim()).filter(Boolean));
  const showValues = url.searchParams.getAll('show');
  const allColumns = ['po', 'bookingNumber', 'coordinator', 'findingStatus', 'poStatus', 'containerStatus', 'supplier', 'country', 'city', 'inspectionDate', 'containerLoadingDate', 'inspector', 'raPtOwner', 'checkIn', 'report', 'reportStatus', 'reference', 'containerNumber', 'invoice', 'sealNumber', 'factoryName', 'shipmentType', 'bookingDate', 'crd', 'etdAt', 'canInspectWithoutLots', 'requestCertificates', 'documentCategory', 'lots', 'documents', 'tlc', 'pspi', 'formattedData', 'ot', 'notes', 'nextAction', 'check'];
  const defaultOpsColumns = ['po', 'bookingNumber', 'coordinator', 'findingStatus', 'poStatus', 'containerStatus', 'supplier', 'country', 'city', 'inspectionDate', 'containerLoadingDate', 'inspector', 'raPtOwner', 'checkIn', 'report', 'reportStatus', 'reference', 'containerNumber', 'invoice', 'sealNumber', 'factoryName', 'shipmentType', 'bookingDate', 'crd', 'etdAt', 'canInspectWithoutLots', 'requestCertificates', 'documentCategory', 'lots', 'documents', 'tlc', 'pspi', 'formattedData', 'ot', 'notes', 'nextAction', 'check'];
  const bookingParams = new URLSearchParams({ pageSize: '100', ...(q ? { search: q } : {}) });

  const [dashboard, queues, inbox, alertSummary, alerts, bookings, paymentItems, clients, clientPartners, clientLocations, inspectors, users, boardColumns, boardViews, workspaceMenu, workspaceFavorites, workspaceHistory] = await Promise.all([
    softFetch('/dashboard/overview', { data: { queues: [], stats: {}, highlights: [] } }, { timeoutMs: 2500, label: 'dashboard overview', userId: currentUserId }),
    softFetch('/queue-views', { data: [] }, { timeoutMs: 2500, label: 'queue views', userId: currentUserId }),
    softFetch('/approval-inbox', { data: [] }, { timeoutMs: 2500, label: 'approval inbox', userId: currentUserId }),
    softFetch('/alerts/monitoring-summary', { data: { totals: { open: 0, acknowledged: 0, resolved: 0 }, severity: { criticalOpen: 0, highOpen: 0, mediumOpen: 0 }, entities: { bookingJobsWithOpenAlerts: 0 } } }, { timeoutMs: 2500, label: 'alert summary', userId: currentUserId }),
    softFetch(`/alerts?${new URLSearchParams({ ...(status ? { status } : {}), ...(severity ? { severity } : {}), ...(alertType ? { alertType } : {}), ...(entityType ? { entityType } : {}), pageSize: '50' }).toString()}`, { data: [] }, { timeoutMs: 2500, label: 'alerts list', userId: currentUserId }),
    withTimeout(fetchJsonWithUser(`/booking-jobs?${bookingParams.toString()}`, currentUserId), 4000, 'booking jobs'),
    softFetch('/payment-requests?pageSize=100', { data: [] }, { timeoutMs: 2500, label: 'payment requests', userId: currentUserId }),
    softFetch('/clients?pageSize=100&includeOwnershipPools=1', { data: [] }, { timeoutMs: 2500, label: 'clients', userId: currentUserId }),
    softFetch('/client-partners?pageSize=300', { data: [] }, { timeoutMs: 2500, label: 'client partners', userId: currentUserId }),
    softFetch('/client-locations?pageSize=300', { data: [] }, { timeoutMs: 2500, label: 'client locations', userId: currentUserId }),
    softFetch('/inspectors?pageSize=100', { data: [] }, { timeoutMs: 2500, label: 'inspectors', userId: currentUserId }),
    softFetch('/users?pageSize=100', { data: [] }, { timeoutMs: 2500, label: 'users', userId: currentUserId }),
    softFetch('/board-columns?boardType=OPERATIONS', { data: [] }, { timeoutMs: 2500, label: 'board columns', userId: currentUserId }),
    softFetch('/board-views?boardType=OPERATIONS', { data: [] }, { timeoutMs: 2500, label: 'board views', userId: currentUserId }),
    softFetch('/workspace-menu', { data: { groups: [] } }, { timeoutMs: 2500, label: 'workspace menu', userId: currentUserId }),
    softFetch('/workspace-favorites', { data: { pins: [] } }, { timeoutMs: 2500, label: 'workspace favorites', userId: currentUserId }),
    softFetch('/workspace-menu?includeHistory=1&take=20', { data: { items: [] } }, { timeoutMs: 2500, label: 'workspace history', userId: currentUserId }),
  ]);

  const flash = url.searchParams.get('flash') ? { message: url.searchParams.get('flash'), type: url.searchParams.get('type') || 'success' } : null;
  const activeClientId = url.searchParams.get('clientId') || '';
  const activeClient = (clients.data || []).find((client) => client.id === activeClientId) || null;
  const customerFieldDefs = Array.isArray(activeClient?.customerFieldDefinitions) ? activeClient.customerFieldDefinitions.filter((item) => item && item.isActive !== false) : [];
  const customerFieldBoardColumns = customerFieldDefs.map((item) => ({
    key: `customer_field:${item.fieldKey}`,
    label: item.label || item.fieldKey,
    type: item.dataType || 'TEXT',
    layer: 'CUSTOMER_FIELD',
    scope: 'CLIENT',
    hiddenByDefault: false,
    defaultVisibility: true,
    customerFieldKey: item.fieldKey,
    customerId: activeClientId,
  }));
  const defaultVisibleCustomKeys = [...(boardColumns.data || []), ...customerFieldBoardColumns].filter((column) => !(column.hiddenByDefault || column.defaultVisibility === false)).map((column) => column.key);
  let visibleKeys = url.searchParams.getAll('visibleKeys');
  if (!visibleKeys.length) visibleKeys = [...defaultOpsColumns, ...defaultVisibleCustomKeys].filter((key) => !baseHiddenColumns.has(key));

  const move = url.searchParams.get('move');
  if (move) {
    const [moveKey, direction] = move.split(':');
    const idx = visibleKeys.indexOf(moveKey);
    if (idx !== -1) {
      const swapIdx = direction === 'up' ? idx - 1 : direction === 'down' ? idx + 1 : idx;
      if (swapIdx >= 0 && swapIdx < visibleKeys.length) {
        const next = [...visibleKeys];
        [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
        visibleKeys = next;
      }
    }
  }

  const effectiveHiddenColumns = new Set([...allColumns, ...defaultVisibleCustomKeys, 'paymentReady'].filter((key) => !visibleKeys.includes(key)));
  const manageColumns = panel === 'manage-columns' ? {
    visibleKeysOrdered: visibleKeys,
    open: true,
    section,
    search: url.searchParams.get('columnSearch') || '',
    layer: url.searchParams.get('columnLayer') || 'ALL',
    type: url.searchParams.get('columnTypeFilter') || 'ALL',
    visibleOnly: url.searchParams.get('visibleOnly') === 'true',
    hiddenOnly: url.searchParams.get('hiddenOnly') === 'true',
    items: [
      { key: 'po', label: 'Booking', type: 'TEXT', layer: 'CORE', scopeLabel: 'Always available', visible: !effectiveHiddenColumns.has('po') },
      { key: 'client', label: 'Client', type: 'TEXT', layer: 'CORE', scopeLabel: 'Always available', visible: !effectiveHiddenColumns.has('client') },
      { key: 'coordinator', label: 'Coordinator', type: 'PERSON', layer: 'CORE', scopeLabel: 'Always available', visible: !effectiveHiddenColumns.has('coordinator') },
      { key: 'inspector', label: 'Lead inspector', type: 'PERSON', layer: 'CORE', scopeLabel: 'Always available', visible: !effectiveHiddenColumns.has('inspector') },
      ...[...(boardColumns.data || []), ...customerFieldBoardColumns].map((column) => ({
        key: column.key,
        label: column.label,
        type: column.type,
        layer: column.layer,
        scopeLabel: column.scope === 'GLOBAL' ? 'Global' : column.scope,
        visible: !effectiveHiddenColumns.has(column.key) && !(column.hiddenByDefault || column.defaultVisibility === false),
      })),
      { key: 'paymentReady', label: 'Payment Ready', type: 'SINGLE_SELECT', layer: 'DERIVED', scopeLabel: 'System', visible: !effectiveHiddenColumns.has('paymentReady') },
    ],
  } : null;

  const editingColumn = editColumnKey ? (boardColumns.data || []).find((column) => column.key === editColumnKey) : null;
  const columnBuilder = (panel === 'add-column' || panel === 'edit-column') ? {
    mode: panel === 'edit-column' ? 'edit' : 'create',
    section,
    editColumnKey,
    open: true,
    values: {
      type: url.searchParams.get('columnType') || editingColumn?.type || 'TEXT',
      scope: url.searchParams.get('scope') || editingColumn?.scope || 'GLOBAL',
      name: url.searchParams.get('columnName') || editingColumn?.label || '',
      description: url.searchParams.get('columnDescription') || editingColumn?.description || '',
      key: url.searchParams.get('columnKey') || editingColumn?.key || '',
      allowedMimeFamily: url.searchParams.get('allowedMimeFamily') || editingColumn?.settingsJson?.allowedMimeFamily || 'ANY',
      maxFiles: url.searchParams.get('maxFiles') || editingColumn?.settingsJson?.maxFiles || '10',
      personSource: url.searchParams.get('personSource') || editingColumn?.settingsJson?.personSource || 'USERS',
      optionsText: url.searchParams.get('optionsText') || ((editingColumn?.optionsJson || []).join('\n')) || '',
      defaultVisibility: url.searchParams.get('defaultVisibility') ? url.searchParams.get('defaultVisibility') !== 'false' : editingColumn ? Boolean(editingColumn.defaultVisibility) : true,
      filterable: url.searchParams.get('filterable') ? url.searchParams.get('filterable') !== 'false' : editingColumn ? Boolean(editingColumn.filterable) : true,
      sortable: url.searchParams.get('sortable') ? url.searchParams.get('sortable') !== 'false' : editingColumn ? Boolean(editingColumn.sortable) : true,
      hiddenByDefault: url.searchParams.get('hiddenByDefault') ? url.searchParams.get('hiddenByDefault') === 'true' : editingColumn ? Boolean(editingColumn.hiddenByDefault) : false,
      clientIds: url.searchParams.getAll('clientIds').length ? url.searchParams.getAll('clientIds') : (editingColumn?.appliesToClientIdsJson || []),
      requestTypes: url.searchParams.getAll('requestTypes').length ? url.searchParams.getAll('requestTypes') : (editingColumn?.appliesToRequestTypesJson || []),
    },
    errors: url.searchParams.get('errorField') && url.searchParams.get('errorMessage') ? { [url.searchParams.get('errorField')]: [url.searchParams.get('errorMessage')] } : {},
    warnings: url.searchParams.getAll('warning'),
    clients: clients.data || [],
    requestTypes: ['PRE_SHIPMENT', 'FACTORY_AUDIT', 'DUPRO', 'LOADING_SUPERVISION'],
  } : null;

  const effectiveColumns = Array.from(effectiveHiddenColumns).join(',');
  const savedViews = boardViews.data || [];
  const selectedView = savedViews.find((item) => item.id === url.searchParams.get('viewId')) || savedViews.find((item) => item.isDefault) || null;
  const currentBoardState = {
    visibleColumns: visibleKeys,
    columnOrder: visibleKeys,
    filters: { status, severity, alertType, entityType, q },
    sort: { value: sort },
    density,
  };
  const selectedState = selectedView?.stateJson || null;
  const isDirty = selectedState ? JSON.stringify(currentBoardState) !== JSON.stringify({
    visibleColumns: selectedState.visibleColumns || [],
    columnOrder: selectedState.columnOrder || [],
    filters: selectedState.filters || {},
    sort: selectedState.sort || {},
    density: selectedState.density || 'compact',
  }) : true;

  const workspaceAdmin = panel === 'workspace-admin' ? {
    open: true,
    groups: (() => {
      const qsGroupIds = url.searchParams.getAll('groupIds');
      const qsGroupLabels = url.searchParams.getAll('groupLabels');
      const qsGroupColors = url.searchParams.getAll('groupColors');
      if (qsGroupIds.length) {
        return qsGroupIds.map((id, index) => ({
          id,
          label: qsGroupLabels[index] || `Workspace ${index + 1}`,
          color: qsGroupColors[index] || '',
          clientIds: ((workspaceMenu?.data?.groups || []).find((group) => group.id === id)?.clients || []).map((client) => client.id),
        }));
      }
      return (workspaceMenu?.data?.groups || []).map((group) => ({
        id: group.id,
        label: group.label,
        color: group.color || '',
        clientIds: (group.clients || []).map((client) => client.id),
      }));
    })(),
    clients: clients.data || [],
    history: workspaceHistory?.data?.items || [],
  } : null;

  const masterDataAdmin = (panel === 'clients-admin' || panel === 'inspectors-admin') ? {
    open: true,
    kind: panel === 'clients-admin' ? 'clients' : 'inspectors',
    clients: clients.data || [],
    clientPartners: clientPartners.data || [],
    clientLocations: clientLocations.data || [],
    inspectors: inspectors.data || [],
    returnTo: url.searchParams.get('returnTo') || '',
  } : null;

  const newCase = (() => {
    if (!newCasePanel) return null;
    const selectedClientId = url.searchParams.get('clientId') || '';
    const requestedPartnerId = url.searchParams.get('partnerId') || '';
    const requestedLocationId = url.searchParams.get('locationId') || '';
    const clientCatalog = clients.data || [];
    const selectedClient = clientCatalog.find((client) => client.id === selectedClientId) || null;
    const activePartners = (selectedClient?.partners || []).filter((item) => item.status !== 'INACTIVE');
    const activeLocations = (selectedClient?.locations || []).filter((item) => item.status !== 'INACTIVE');
    const normalize = (value) => String(value || '').trim().toLowerCase();
    const scorePartner = (partner) => {
      let score = 0;
      if (partner.isPrimary) score += 100;
      if (partner.partnerType === 'SUPPLIER') score += 35;
      if (partner.partnerType === 'FREIGHT_FORWARDER') score += 10;
      if (partner.contactPerson) score += 4;
      if (partner.country && normalize(partner.country) === normalize(selectedClient?.country)) score += 8;
      if (partner.city) score += 2;
      return score;
    };
    const sortedPartners = [...activePartners].sort((a, b) => scorePartner(b) - scorePartner(a) || String(a.companyName || '').localeCompare(String(b.companyName || '')));
    const preferredPartner = requestedPartnerId
      ? sortedPartners.find((partner) => partner.id === requestedPartnerId) || null
      : sortedPartners[0] || null;
    const availableLocations = requestedPartnerId
      ? activeLocations.filter((location) => !location.partnerId || location.partnerId === requestedPartnerId)
      : activeLocations;
    const scoreLocation = (location, partnerId) => {
      let score = 0;
      if (partnerId && location.partnerId === partnerId) score += 120;
      if (!location.partnerId) score += 15;
      if (location.isPrimary) score += 80;
      if (location.locationType === 'FACTORY') score += 30;
      if (location.locationType === 'FACTORY_WAREHOUSE') score += 18;
      if (location.locationType === 'CFS') score += 8;
      if (location.country && normalize(location.country) === normalize(selectedClient?.country)) score += 10;
      if (location.city) score += 4;
      if (location.personInCharge) score += 2;
      return score;
    };
    const sortedLocations = [...availableLocations].sort((a, b) => scoreLocation(b, preferredPartner?.id || requestedPartnerId) - scoreLocation(a, preferredPartner?.id || requestedPartnerId) || String(a.locationName || '').localeCompare(String(b.locationName || '')));
    const preferredLocation = requestedLocationId
      ? activeLocations.find((location) => location.id === requestedLocationId) || null
      : sortedLocations[0] || null;
    const assignments = selectedClient?.userAssignments || [];
    const rolePick = (...roles) => roles.map((role) => assignments.find((item) => item.role === role && item.isPrimary)?.userId
      || assignments.find((item) => item.role === role)?.userId
      || '').find(Boolean) || '';
    const inferredPartnerId = requestedPartnerId || preferredPartner?.id || '';
    const locationCandidates = inferredPartnerId
      ? activeLocations.filter((location) => !location.partnerId || location.partnerId === inferredPartnerId)
      : activeLocations;
    const inferredLocationId = requestedLocationId
      || (locationCandidates.sort((a, b) => scoreLocation(b, inferredPartnerId) - scoreLocation(a, inferredPartnerId) || String(a.locationName || '').localeCompare(String(b.locationName || '')))[0]?.id)
      || '';
    const resolvedLocation = activeLocations.find((location) => location.id === inferredLocationId) || preferredLocation;
    const inferredSupplierName = url.searchParams.get('supplierName') || preferredPartner?.companyName || '';
    const inferredCountry = url.searchParams.get('country') || resolvedLocation?.country || selectedClient?.country || '';
    const inferredCity = url.searchParams.get('city') || resolvedLocation?.city || '';
    const suggestionSummary = [];
    if (preferredPartner) suggestionSummary.push(`Partner → ${preferredPartner.companyName}`);
    if (resolvedLocation) suggestionSummary.push(`Location → ${resolvedLocation.locationName}`);
    if (rolePick('COORDINATOR')) suggestionSummary.push('Coordinator suggested');
    if (rolePick('ACCOUNT_MANAGER', 'ASSISTANT_MANAGER')) suggestionSummary.push('Owner suggested');
    return {
      open: true,
      step: url.searchParams.get('newCaseStep') || '1',
      clients: clientCatalog,
      values: {
        clientId: selectedClientId,
        partnerId: inferredPartnerId,
        locationId: inferredLocationId,
        supplierName: inferredSupplierName,
        referenceNo: url.searchParams.get('referenceNo') || '',
        country: inferredCountry,
        city: inferredCity,
        inspectionDateLast: url.searchParams.get('inspectionDateLast') || '',
        remarks: url.searchParams.get('remarks') || '',
        leadInspectorId: url.searchParams.get('leadInspectorId') || '',
        coordinatorUserId: url.searchParams.get('coordinatorUserId') || rolePick('COORDINATOR'),
        raPtOwnerUserId: url.searchParams.get('raPtOwnerUserId') || rolePick('ASSISTANT_MANAGER', 'ACCOUNT_MANAGER'),
        currentOwnerUserId: url.searchParams.get('currentOwnerUserId') || rolePick('ACCOUNT_MANAGER', 'COORDINATOR') || '',
      },
      suggestions: {
        partnerAutoFilled: !requestedPartnerId && Boolean(preferredPartner),
        locationAutoFilled: !requestedLocationId && Boolean(resolvedLocation),
        coordinatorAutoFilled: !url.searchParams.get('coordinatorUserId') && Boolean(rolePick('COORDINATOR')),
        ownerAutoFilled: !url.searchParams.get('currentOwnerUserId') && Boolean(rolePick('ACCOUNT_MANAGER', 'ASSISTANT_MANAGER', 'COORDINATOR')),
        preferredPartner,
        preferredLocation: resolvedLocation || null,
        partnerChoices: sortedPartners.slice(0, 3),
        locationChoices: [...locationCandidates].sort((a, b) => scoreLocation(b, inferredPartnerId) - scoreLocation(a, inferredPartnerId) || String(a.locationName || '').localeCompare(String(b.locationName || ''))).slice(0, 3),
        summary: suggestionSummary,
      },
      errors: url.searchParams.get('errorField') && url.searchParams.get('errorMessage') ? { [url.searchParams.get('errorField')]: [url.searchParams.get('errorMessage')] } : {},
      inspectors: inspectors.data || [],
      users: users.data || [],
      clientPartners: clientPartners.data || [],
      clientLocations: clientLocations.data || [],
    };
  })();

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  const bookingRows = bookings.data || [];
  const clientBoardMap = new Map();
  bookingRows.forEach((booking) => {
    const clientId = booking.client?.id || 'unassigned';
    const current = clientBoardMap.get(clientId) || {
      key: clientId,
      label: booking.client?.name || 'Unassigned',
      count: 0,
      href: `/?section=operations${booking.client?.id ? `&clientId=${encodeURIComponent(booking.client.id)}` : '&clientId=unassigned'}`,
    };
    current.count += 1;
    clientBoardMap.set(clientId, current);
  });
  const clientBoards = Array.from(clientBoardMap.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const importBatches = page === 'imports'
    ? await softFetch('/import-batches?pageSize=50', { data: [] }, { timeoutMs: 2500, label: 'import batches', userId: currentUserId })
    : null;
  const usersPageActive = page === 'users';
  const selectedUserId = usersPageActive ? (url.searchParams.get('userId') || '') : '';
  const selectedUserMode = usersPageActive ? (url.searchParams.get('userMode') || 'detail') : 'detail';
  const userQuery = usersPageActive ? (url.searchParams.get('q') || '').trim() : '';
  const userRole = usersPageActive ? (url.searchParams.get('role') || '').trim() : '';
  const userPermissionRole = usersPageActive ? (url.searchParams.get('permissionRole') || '').trim() : '';
  const userStatus = usersPageActive ? (url.searchParams.get('status') || '').trim() : '';
  const userRaPt = usersPageActive ? (url.searchParams.get('raPt') || '').trim() : '';
  const userSegment = usersPageActive ? (url.searchParams.get('segment') || 'all').trim() : 'all';
  let usersManagementItems = users.data || [];
  if (usersPageActive) {
    if (userQuery) {
      const qLower = userQuery.toLowerCase();
      usersManagementItems = usersManagementItems.filter((item) => [item.fullName, item.email, item.phone, item.role, item.permissionRole, item.title].filter(Boolean).join(' ').toLowerCase().includes(qLower));
    }
    if (userRole) usersManagementItems = usersManagementItems.filter((item) => item.role === userRole);
    if (userStatus) usersManagementItems = usersManagementItems.filter((item) => item.status === userStatus);
    if (userPermissionRole) usersManagementItems = usersManagementItems.filter((item) => item.permissionRole === userPermissionRole);
    if (userRaPt === 'yes') usersManagementItems = usersManagementItems.filter((item) => isRaPtTitleLike(item.title));
    if (userRaPt === 'no') usersManagementItems = usersManagementItems.filter((item) => !isRaPtTitleLike(item.title));
    if (userSegment === 'coordinators') {
      usersManagementItems = usersManagementItems.filter((item) => {
        const legacyRole = String(item.role || '').toUpperCase();
        const permRole = String(item.permissionRole || '').toUpperCase();
        const title = String(item.title || '').toUpperCase();
        return legacyRole.includes('COORDINATOR') || permRole.includes('COORDINATOR') || title.includes('COORDINATOR');
      });
    }
    if (userSegment === 'ra-pt') {
      usersManagementItems = usersManagementItems.filter((item) => isRaPtTitleLike(item.title));
    }
  }
  const selectedUserDetailEnvelope = usersPageActive && selectedUserId
    ? await fetchJsonWithUser(`/users/${selectedUserId}`, currentUserId).catch(() => null)
    : null;
  const selectedUserDetail = selectedUserDetailEnvelope?.data ? {
    ...selectedUserDetailEnvelope.data,
    ...(url.searchParams.has('fullName') ? { fullName: url.searchParams.get('fullName') || '' } : {}),
    ...(url.searchParams.has('email') ? { email: url.searchParams.get('email') || '' } : {}),
    ...(url.searchParams.has('phone') ? { phone: url.searchParams.get('phone') || '' } : {}),
    ...(url.searchParams.has('title') ? { title: url.searchParams.get('title') || '' } : {}),
    ...(url.searchParams.has('role') ? { role: url.searchParams.get('role') || '' } : {}),
    ...(url.searchParams.has('status') ? { status: url.searchParams.get('status') || '' } : {}),
    ...(url.searchParams.has('permissionRole') ? { permissionRole: url.searchParams.get('permissionRole') || null } : {}),
    fieldErrors: ['fullName', 'email', 'role', 'status', 'permissionRole'].reduce((acc, field) => {
      const message = url.searchParams.get(`error_${field}`);
      if (message) acc[field] = message;
      return acc;
    }, {}),
  } : null;
  const selectedUserBookings = usersPageActive && selectedUserId
    ? bookingRows.filter((row) => row.coordinator?.id === selectedUserId || row.raPtOwner?.id === selectedUserId || row.currentOwner?.id === selectedUserId)
    : [];
  const selectedUserActivity = usersPageActive && selectedUserId
    ? selectedUserBookings.flatMap((row) => ([
        row.updatedAt ? { label: `Case updated · ${row.bookingNumber || row.id}`, at: row.updatedAt, meta: [row.client?.name, row.partner?.companyName || row.supplierName, row.caseStage, row.caseSubstatus].filter(Boolean).join(' · '), bookingId: row.id } : null,
        row.lastCheckInAt ? { label: `Check-in recorded · ${row.bookingNumber || row.id}`, at: row.lastCheckInAt, meta: row.nextAction || row.caseSubstatus || '', bookingId: row.id } : null,
        row.inspectionDateLast ? { label: `Inspection tracked · ${row.bookingNumber || row.id}`, at: row.inspectionDateLast, meta: [row.location?.locationName, row.country, row.city].filter(Boolean).join(' · '), bookingId: row.id } : null,
      ].filter(Boolean))).sort((a, b) => new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime()).slice(0, 16)
    : [];
  const selectedImportBatch = page === 'imports' && url.searchParams.get('batchId')
    ? await softFetch(`/import-batches/${encodeURIComponent(url.searchParams.get('batchId'))}`, { data: null }, { timeoutMs: 2500, label: 'import batch detail', userId: currentUserId })
    : null;
  const selectedImportBatchRows = page === 'imports' && url.searchParams.get('batchId')
    ? await softFetch(`/import-batches/${encodeURIComponent(url.searchParams.get('batchId'))}/rows?pageSize=200`, { data: [] }, { timeoutMs: 2500, label: 'import batch rows', userId: currentUserId })
    : null;

  const embeddedManagement = newCasePanel
    ? {
        kind: 'new-case',
        body: renderNewCasePage(newCase || {}, flash),
        returnTo: '/?section=operations&panel=new-case',
      }
    : page === 'users'
    ? {
        kind: 'users',
        items: usersManagementItems,
        filters: { q: userQuery, role: userRole, permissionRole: userPermissionRole, status: userStatus, raPt: userRaPt, segment: userSegment },
        selectedUser: selectedUserDetail || (users.data || []).find((row) => row.id === selectedUserId) || null,
        selectedUserMode,
        selectedUserBookings,
        selectedUserActivity,
        returnTo: '/?section=operations&page=users',
      }
    : page === 'clients'
    ? {
        kind: 'clients',
        items: clients.data || [],
        drawer: url.searchParams.get('drawer') ? { mode: url.searchParams.get('drawer'), item: url.searchParams.get('drawer') === 'edit' ? (clients.data || []).find((row) => row.id === url.searchParams.get('id')) || null : null } : null,
        returnTo: '/?section=operations&page=clients',
      }
    : page === 'contacts'
      ? {
          kind: 'contacts',
          items: (() => {
            let rows = clientPartners.data || [];
            const q = (url.searchParams.get('q') || '').trim().toLowerCase();
            const sort = (url.searchParams.get('sort') || '').trim();
            if (q) rows = rows.filter((item) => [item.companyName, item.partnerType, item.client?.name, item.contactPerson, item.email, item.country, item.notes].filter(Boolean).join(' ').toLowerCase().includes(q));
            if (sort === 'name-asc') rows = [...rows].sort((a,b) => String(a.companyName || '').localeCompare(String(b.companyName || '')));
            if (sort === 'name-desc') rows = [...rows].sort((a,b) => String(b.companyName || '').localeCompare(String(a.companyName || '')));
            if (sort === 'country-asc') rows = [...rows].sort((a,b) => String(a.country || '').localeCompare(String(b.country || '')));
            if (sort === 'type-asc') rows = [...rows].sort((a,b) => String(a.partnerType || '').localeCompare(String(b.partnerType || '')));
            return rows;
          })(),
          q: url.searchParams.get('q') || '',
          sort: url.searchParams.get('sort') || '',
          returnTo: '/?section=operations&page=contacts',
        }
      : page === 'locations'
        ? {
            kind: 'locations',
            items: (() => {
              let rows = clientLocations.data || [];
              const q = (url.searchParams.get('q') || '').trim().toLowerCase();
              const sort = (url.searchParams.get('sort') || '').trim();
              if (q) rows = rows.filter((item) => [item.locationName, item.locationType, item.client?.name, item.partner?.companyName, item.personInCharge, item.email, item.country, item.city, item.address, item.notes].filter(Boolean).join(' ').toLowerCase().includes(q));
              if (sort === 'name-asc') rows = [...rows].sort((a,b) => String(a.locationName || '').localeCompare(String(b.locationName || '')));
              if (sort === 'name-desc') rows = [...rows].sort((a,b) => String(b.locationName || '').localeCompare(String(a.locationName || '')));
              if (sort === 'country-asc') rows = [...rows].sort((a,b) => String(a.country || '').localeCompare(String(b.country || '')));
              if (sort === 'type-asc') rows = [...rows].sort((a,b) => String(a.locationType || '').localeCompare(String(b.locationType || '')));
              return rows;
            })(),
            q: url.searchParams.get('q') || '',
            sort: url.searchParams.get('sort') || '',
            returnTo: '/?section=operations&page=locations',
          }
    : page === 'inspectors'
      ? {
          kind: 'inspectors',
          items: inspectors.data || [],
          drawer: url.searchParams.get('drawer') ? { mode: url.searchParams.get('drawer'), item: url.searchParams.get('drawer') === 'edit' ? (inspectors.data || []).find((row) => row.id === url.searchParams.get('id')) || null : null } : null,
          returnTo: '/?section=operations&page=inspectors',
        }
      : page === 'imports'
        ? {
            kind: 'imports',
            items: importBatches?.data || [],
            selectedBatch: selectedImportBatch?.data || null,
            selectedRows: selectedImportBatchRows?.data || [],
            selectedTemplateKey: url.searchParams.get('templateKey') || 'BOARD_CASES_V1',
            customers: clients.data || [],
            returnTo: '/?section=operations&page=imports',
          }
        : null;

  res.end(renderHomePage({
    section,
    dashboard,
    queues,
    inbox,
    alertSummary,
    alerts,
    bookings,
    paymentRequests: paymentItems,
    alertFilters: { status, severity, alertType, entityType, q, sort, density, columns: effectiveColumns, view, section, clientId: url.searchParams.get('clientId') || '', paymentStatus },
    flash,
    alertId,
    paymentRequestId,
    bookingId,
    columnBuilder,
    manageColumns,
    workspaceAdmin,
    masterDataAdmin,
    newCase,
    customColumns: [...(boardColumns.data || []), ...customerFieldBoardColumns],
    clientBoards,
    savedViewsState: { views: savedViews, currentView: selectedView, isDirty, isAdHoc: !selectedView, currentBoardState },
    workspaceMenu,
    workspaceFavorites,
    inspectors: inspectors.data || [],
    users: users.data || [],
    clientPartners: clientPartners.data || [],
    clientLocations: clientLocations.data || [],
    embeddedManagement,
    currentUserId,
  }));
  return true;
}

module.exports = {
  handleHomePage,
};
