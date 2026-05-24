const { esc, formatMoney, formatDate, formatDateTime } = require('./utils');
const { renderInlineEditHint, renderInlineBoardEditor, buildInlineEditorScript } = require('./inline-editor');

function summarizeText(value, max = 32) {
  const text = String(value || '').trim();
  if (!text) return '<span class="muted">—</span>';
  const short = text.length > max ? `${text.slice(0, max - 1)}…` : text;
  return `<span title="${esc(text)}">${esc(short)}</span>`;
}

function userLookupFromPools(client = null) {
  const pools = client?.ownershipPools || {};
  const users = [
    ...(pools.coordinators?.users || []),
    ...(pools.raPtOwners?.users || []),
    ...(pools.currentOwners?.users || []),
  ];
  const map = new Map();
  users.forEach((user) => { if (user?.id && !map.has(user.id)) map.set(user.id, user); });
  return map;
}
const { renderSidePanel, buildBoardHref, renderQueueShell, renderQueueActionBar, renderSummaryMetricCards, renderPaymentQueueTable } = require('./board-ui');
const { renderAlertQueueTable } = require('./queue-renderers');
const { renderOperationsBoardShell } = require('./operations-board');
const { buildBookingPanelBody, buildPaymentPanelBody, buildAlertPanelBody } = require('./panel-builders');
const { renderLightDetailPage } = require('./detail-page-ui');
const { buildClientsManagementBody, buildContactsManagementBody, buildLocationsManagementBody, buildContactDetailPanelBody, buildLocationDetailPanelBody, buildInspectorsManagementBody, buildUsersManagementBody, buildImportsManagementBody } = require('./master-data-pages');
const { buildPaymentRequestDetailBody } = require('./payment-detail-sections');
const { buildBookingDetailBody } = require('./booking-detail-sections');
const { buildAlertDetailBody } = require('./alert-detail-sections');
const { buildClientDetailBody } = require('./client-detail-sections');
const { buildInspectorDetailBody } = require('./inspector-detail-sections');
const { buildUserDetailBody, buildUserEditBody } = require('./user-detail-sections');
const { buildSecurityReportBody } = require('./security-report-page');
const { buildPermissionAdminBody } = require('./permission-admin-page');
const { renderAppStyles } = require('./styles');

function renderNewCaseDrawer(newCase = {}) {
  if (!newCase.open || newCase.asPage) return '';
  const values = newCase.values || {};
  const errors = newCase.errors || {};
  const step = String(newCase.step || '1');
  const clients = newCase.clients || [];
  const inspectors = newCase.inspectors || [];
  const clientPartners = newCase.clientPartners || [];
  const clientLocations = newCase.clientLocations || [];
  const errorFor = (field) => (errors[field] || []).map((msg) => `<div class="field-error">${esc(msg)}</div>`).join('');
  const clientItems = clients.map((client) => ({ id: client.id, label: client.name, meta: [client.country, client.contactName || client.contactEmail || client.contactPhone].filter(Boolean).join(' · ') || 'Client record' }));
  const newCaseDraftQuery = new URLSearchParams({ section: 'operations', panel: 'new-case', newCaseStep: step });
  ['clientId','bookingNumber','referenceNo','partnerId','locationId','supplierName','poNumber','shipmentType','findingStatus','poStatus','containerStatus','bookingDate','cargoReadyDate','country','city','containerLoadingDate','etdAt','inspectionDateLast','canInspectWithoutLots','requestCertificates','certificateRequested','certificateReceived','certificateVerified','documentCategory','lotsText','documentsText','tlcText','pspiText','formattedDataText','invoiceNumber','sealNumber','otDuration','reportCaptured','remarks','leadInspectorId','coordinatorUserId','raPtOwnerUserId','currentOwnerUserId'].forEach((field) => {
    if (values[field]) newCaseDraftQuery.set(field, values[field]);
  });
  const createClientHref = `/?section=operations&page=clients&returnTo=${encodeURIComponent(`/?${newCaseDraftQuery.toString()}`)}`;
  const pickerField = (label, name, selectedValue, items, placeholder, helpText = '', createOption = null) => {
    const selected = items.find((item) => item.id === selectedValue) || null;
    const options = items.map((item) => `<option value="${esc(item.id)}" ${item.partnerId ? `data-partner-id="${esc(item.partnerId)}"` : ''} ${item.meta ? `data-picker-meta="${esc(item.meta)}"` : ''} ${selectedValue === item.id ? 'selected' : ''}>${esc(item.label)}</option>`).join('');
    const createResult = createOption ? `<button type="button" class="entity-picker-result entity-picker-result-create" data-picker-create data-create-href="${esc(createOption.href)}"><span class="entity-picker-result-label">${esc(createOption.label)}</span><span class="entity-picker-result-meta">${esc(createOption.meta || 'Open create flow')}</span></button>` : '';
    const results = items.map((item) => `<button type="button" class="entity-picker-result ${selectedValue === item.id ? 'active' : ''}" data-picker-result data-value="${esc(item.id)}" data-label="${esc(item.label)}" data-meta="${esc(item.meta || '')}" ${item.partnerId ? `data-partner-id="${esc(item.partnerId)}"` : ''}><span class="entity-picker-result-label">${esc(item.label)}</span><span class="entity-picker-result-meta">${esc(item.meta || 'Record')}</span></button>`).join('');
    const createNativeOption = createOption ? `<option value="__create_new__" data-create-href="${esc(createOption.href)}">${esc(createOption.label)}</option>` : '';
    return `<label class="field-stack searchable-select entity-picker"><div class="label">${label}</div><div class="entity-picker-shell"><button type="button" class="entity-picker-selected ${selected ? 'has-selection' : ''}" data-picker-toggle aria-expanded="false"><div class="entity-picker-kicker">${esc(label)}</div><div class="entity-picker-value" data-picker-value>${esc(selected?.label || placeholder)}</div><div class="entity-picker-meta" data-picker-meta>${esc(selected?.meta || helpText || 'Search or pick from records')}</div><div class="entity-picker-chevron">▾</div></button><div class="entity-picker-popover" data-picker-popover hidden><input type="text" data-picker-search data-picker-target="${name}" value="${esc(selected?.label || '')}" placeholder="${esc(placeholder)}" autocomplete="off" /><div class="entity-picker-results" data-picker-results>${results || `<div class="entity-picker-empty">${esc(placeholder)}</div>`}${createResult}</div></div><select name="${name}" data-picker-select><option value="">${esc(placeholder)}</option>${options}${createNativeOption}</select></div>${helpText ? `<div class="field-help">${esc(helpText)}</div>` : ''}</label>`;
  };
  const mapPoolUsers = (items = []) => items.map((user) => ({ id: user.id, label: `${user.fullName}${user.title ? ` · ${user.title}` : user.role ? ` · ${user.role}` : ''}`, meta: user.email || user.title || user.role || 'Internal user' }));
  const ownershipPools = selectedClient?.ownershipPools || {};
  const coordinatorItems = mapPoolUsers(ownershipPools.coordinators?.users || []);
  const raPtItems = mapPoolUsers(ownershipPools.raPtOwners?.users || []);
  const ownerItems = mapPoolUsers(ownershipPools.currentOwners?.users || []);
  const inspectorItems = inspectors.map((inspector) => ({ id: inspector.id, label: `${inspector.fullName}${inspector.country ? ` · ${inspector.country}` : ''}`, meta: [inspector.city, inspector.email].filter(Boolean).join(' · ') || 'Inspector record' }));
  const selectedClientId = values.clientId || '';
  const selectedClient = clients.find((client) => client.id === selectedClientId) || null;
  if (selectedClientId && !values.country && selectedClient?.country) values.country = selectedClient.country;
  const pooledUsers = userLookupFromPools(selectedClient);
  const baseFields = `
    ${pickerField('Client', 'clientId', values.clientId, clientItems, 'Select client', selectedClient ? `Selected client: ${selectedClient.name}` : 'Choose the client first so Cargo can infer context.', { label: '+ Create new client', href: createClientHref, meta: 'Open client management to add a new record' })}${errorFor('clientId')}
    <label class="field-stack"><div class="label">Booking number</div><input name="bookingNumber" value="${esc(values.bookingNumber || '')}" placeholder="VN-2026-001" required />${errorFor('bookingNumber')}</label>
    <label class="field-stack"><div class="label">Reference no</div><input name="referenceNo" value="${esc(values.referenceNo || '')}" placeholder="Optional external reference" /></label>`;
  const selectedPartnerId = values.partnerId || '';
  const selectedLocationId = values.locationId || '';
  const filteredPartners = selectedClientId ? clientPartners.filter((item) => item.clientId === selectedClientId && item.status !== 'INACTIVE') : [];
  const allClientLocations = selectedClientId ? clientLocations.filter((item) => item.clientId === selectedClientId && item.status !== 'INACTIVE') : [];
  const filteredLocations = selectedClientId ? allClientLocations.filter((item) => (!selectedPartnerId || !item.partnerId || item.partnerId === selectedPartnerId)) : [];
  const partnerItems = filteredPartners.map((item) => ({ id: item.id, label: `${item.companyName}${item.contactPerson ? ` · ${item.contactPerson}` : ''}`, meta: [item.partnerType, item.country, item.city].filter(Boolean).join(' · ') || 'Partner record' }));
  const locationItems = filteredLocations.map((item) => ({ id: item.id, label: `${item.locationName}${item.locationType ? ` · ${item.locationType}` : ''}`, partnerId: item.partnerId || '', meta: [item.city, item.country, item.personInCharge].filter(Boolean).join(' · ') || 'Location record' }));
  const selectedPartner = filteredPartners.find((item) => item.id === selectedPartnerId) || null;
  const selectedLocation = allClientLocations.find((item) => item.id === selectedLocationId) || null;
  const locationHelpText = !selectedClientId
    ? 'Choose client first to unlock location suggestions.'
    : selectedPartner
      ? `Showing locations that match ${selectedPartner.companyName} or are usable across partners.`
      : allClientLocations.length
        ? 'Showing all active locations for this client. Pick a partner to narrow the list.'
        : 'No active location records found for this client yet.';
  const selectedClientMeta = selectedClient ? `<div class="hint-grid section-tight"><div><div class="label">Client selected</div><div class="value">${esc(selectedClient.name)}</div></div><div><div class="label">Preferred country</div><div class="value">${esc(selectedClient.country || values.country || '—')}</div></div><div><div class="label">Contact</div><div class="value">${esc(selectedClient.contactName || selectedClient.contactEmail || selectedClient.contactPhone || '—')}</div></div></div>` : '<div class="field-help">Pick client first. Supplier, location and ownership suggestions become much easier after that.</div>';
  const autoFillChips = [
    newCase.suggestions?.partnerAutoFilled ? 'Supplier suggested' : '',
    newCase.suggestions?.locationAutoFilled ? 'Location suggested' : '',
    newCase.suggestions?.coordinatorAutoFilled ? 'Coordinator suggested' : '',
    newCase.suggestions?.ownerAutoFilled ? 'Owner suggested' : '',
  ].filter(Boolean);
  const suggestionRows = [];
  if (newCase.suggestions?.preferredPartner) suggestionRows.push({ label: 'Best partner match', value: newCase.suggestions.preferredPartner.companyName, meta: newCase.suggestions.preferredPartner.partnerType || 'Partner record' });
  if (newCase.suggestions?.preferredLocation) suggestionRows.push({ label: 'Best location match', value: newCase.suggestions.preferredLocation.locationName, meta: newCase.suggestions.preferredLocation.locationType || 'Location record' });
  if (values.coordinatorUserId) suggestionRows.push({ label: 'Coordinator default', value: pooledUsers.get(values.coordinatorUserId)?.fullName || 'Suggested', meta: 'From ownership pool' });
  if (values.currentOwnerUserId) suggestionRows.push({ label: 'Current owner default', value: pooledUsers.get(values.currentOwnerUserId)?.fullName || 'Suggested', meta: 'From ownership pool' });
  const alternativePartnerChips = (newCase.suggestions?.partnerChoices || []).filter((item) => item.id !== selectedPartnerId).map((item) => `<span class="chip">${esc(item.companyName)}</span>`).join('');
  const alternativeLocationChips = (newCase.suggestions?.locationChoices || []).filter((item) => item.id !== selectedLocationId).map((item) => `<span class="chip">${esc(item.locationName)}</span>`).join('');
  const reviewSupplier = values.supplierName || selectedPartner?.companyName || '';
  const reviewLocation = selectedLocation?.locationName || '';
  const readinessItems = [
    { label: 'Client', value: selectedClient?.name || '', ready: Boolean(selectedClient?.name) },
    { label: 'Booking no', value: values.bookingNumber || '', ready: Boolean(values.bookingNumber) },
    { label: 'Supplier', value: reviewSupplier || '', ready: Boolean(reviewSupplier) },
    { label: 'Location', value: reviewLocation || '', ready: Boolean(reviewLocation) },
    { label: 'Owner', value: users.find((user) => user.id === values.currentOwnerUserId)?.fullName || '', ready: Boolean(values.currentOwnerUserId) },
    { label: 'Inspector', value: inspectors.find((inspector) => inspector.id === values.leadInspectorId)?.fullName || '', ready: Boolean(values.leadInspectorId) },
  ];
  const readyCount = readinessItems.filter((item) => item.ready).length;
  const readinessTone = readyCount >= 5 ? 'ready' : readyCount >= 3 ? 'warm' : 'needs-work';
  const missingLocationGuidance = selectedClientId && !allClientLocations.length
    ? `<div class="card soft section-tight"><div class="section-title"><h2>Location records missing</h2><span class="sub">Form hiểu là client này chưa có location master data usable.</span></div><div class="field-help">Chưa có location nào cho client này, nên Đệ không thể auto-pick execution site. Thêm location trong CRM để lần sau form tự hiểu ngữ cảnh tốt hơn.</div><div class="chip-row"><a class="ghost-link" href="/clients/${encodeURIComponent(selectedClientId)}">Open ${esc(selectedClient?.name || 'client')} CRM</a></div></div>`
    : selectedClientId && selectedPartnerId && !filteredLocations.length
      ? `<div class="card soft section-tight"><div class="section-title"><h2>No location matches this partner yet</h2><span class="sub">Partner đã đổi, nhưng chưa có location linked tương ứng.</span></div><div class="field-help">Đệ đã lọc theo partner hiện tại. Nếu đây là supplier/location hợp lệ ngoài đời, chỉ cần link thêm location record trong client CRM.</div><div class="chip-row"><a class="ghost-link" href="/clients/${encodeURIComponent(selectedClientId)}">Open ${esc(selectedClient?.name || 'client')} CRM</a></div></div>`
      : '';
  const detailFields = `
    <div class="case-setup-grid">
      <div class="card case-intake-card case-context-card"><div class="section-title"><h2>Client context</h2><span class="sub">Use master data first, type fallback only when needed.</span></div>${selectedClientMeta}${autoFillChips.length ? `<div class="chip-row">${autoFillChips.map((item) => `<span class="chip success">${esc(item)}</span>`).join('')}</div>` : ''}${selectedClientId ? `<div class="chip-row"><a class="ghost-link" href="/clients/${encodeURIComponent(selectedClientId)}">Open ${esc(selectedClient?.name || 'client')} CRM</a></div>` : ''}${suggestionRows.length ? `<div class="drawer-section case-soft-panel"><div class="label">Suggested defaults</div><div class="hint-grid section-tight">${suggestionRows.map((row) => `<div><div class="label">${esc(row.label)}</div><div class="value">${esc(row.value || '—')}</div><div class="field-help">${esc(row.meta || '')}</div></div>`).join('')}</div></div>` : ''}</div>
      <div class="card case-intake-card case-context-card"><div class="section-title"><h2>Supplier + location</h2><span class="sub">Structured references first, so case ops starts clean.</span></div><div class="two-col">
        ${pickerField('Supplier contact', 'partnerId', values.partnerId, partnerItems, selectedClientId ? 'Select supplier / FF contact' : 'Choose client first')}
        ${pickerField('Location', 'locationId', values.locationId, locationItems, selectedClientId ? 'Select location' : 'Choose client first', locationHelpText)}
      </div>
      ${missingLocationGuidance}
      ${selectedPartner || selectedLocation ? `<div class="hint-grid section-tight case-selection-strip">${selectedPartner ? `<div><div class="label">Selected partner</div><div class="value">${esc(selectedPartner.companyName)}</div><div class="field-help">${esc([selectedPartner.partnerType, selectedPartner.contactPerson, selectedPartner.country].filter(Boolean).join(' · ') || 'Structured partner record')}</div></div>` : ''}${selectedLocation ? `<div><div class="label">Selected location</div><div class="value">${esc(selectedLocation.locationName)}</div><div class="field-help">${esc([selectedLocation.locationType, selectedLocation.city, selectedLocation.country].filter(Boolean).join(' · ') || 'Structured location record')}</div></div>` : ''}</div>` : ''}
      ${alternativePartnerChips || alternativeLocationChips ? `<div class="card soft section-tight case-soft-panel"><div class="section-title"><h2>Other likely matches</h2><span class="sub">Giảm cảnh user phải tự dò lại từ đầu.</span></div>${alternativePartnerChips ? `<div><div class="label">Partner options</div><div class="chip-row">${alternativePartnerChips}</div></div>` : ''}${alternativeLocationChips ? `<div><div class="label">Location options</div><div class="chip-row">${alternativeLocationChips}</div></div>` : ''}</div>` : ''}</div>
      <div class="card case-intake-card case-context-card"><div class="section-title"><h2>Operational details</h2><span class="sub">Keep the case board-ready from the first save.</span></div><div class="two-col">
        <label class="field-stack"><div class="label">Supplier text snapshot</div><input name="supplierName" value="${esc(values.supplierName || '')}" placeholder="Optional legacy fallback; usually auto-filled from selected partner" /></label>
        <label class="field-stack"><div class="label">Inspection date</div><input type="date" name="inspectionDateLast" value="${esc(values.inspectionDateLast || '')}" /></label>
      </div>
      <div class="two-col">
        <label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(values.country || selectedClient?.country || '')}" placeholder="Vietnam" /></label>
        <label class="field-stack"><div class="label">City</div><input name="city" value="${esc(values.city || '')}" placeholder="Ho Chi Minh City" /></label>
      </div></div>
      <div class="card case-intake-card case-context-card"><div class="section-title"><h2>Ownership</h2><span class="sub">Assign the right people now so the case lands cleanly on the board.</span></div><div class="two-col">${pickerField('Coordinator', 'coordinatorUserId', values.coordinatorUserId, userItems, 'Select coordinator')}${pickerField('RA/PT owner', 'raPtOwnerUserId', values.raPtOwnerUserId, userItems, 'Select RA/PT owner')}</div><div class="two-col">${pickerField('Current owner', 'currentOwnerUserId', values.currentOwnerUserId, userItems, 'Select current owner')}${pickerField('Lead inspector', 'leadInspectorId', values.leadInspectorId, inspectorItems, 'Select inspector later')}</div></div>
    </div>
    <div class="card case-intake-card case-context-card"><div class="section-title"><h2>Remarks</h2><span class="sub">Optional context before creating the case.</span></div><label class="field-stack"><div class="label">Remarks</div><textarea name="remarks" placeholder="Optional notes">${esc(values.remarks || '')}</textarea></label></div>`;
  return `<div class="drawer-backdrop"></div><aside class="drawer drawer-wide drawer-case-intake"><div class="drawer-head drawer-head-intake"><div class="drawer-head-main"><div class="case-step-rail"><span class="case-step-pill active">Step ${esc(step)}</span><span class="case-step-divider"></span><span class="case-step-copy">${step === '1' ? 'Start with the core intake signal' : 'Apply context and launch a clean case'}</span></div><div><h2>Create New Case</h2><div class="muted">${step === '1' ? 'Đây là intake flow chính của Cargo — ngắn, rõ, nhưng phải nhìn có trọng lượng.' : 'Step 2 hoàn thiện context để case lên board sạch, ít phải dọn tay.'}</div></div></div><a class="drawer-close" href="/">✕</a></div>${step === '1' ? `<form method="GET" action="/" class="drawer-body drawer-body-intake"><input type="hidden" name="section" value="operations" /><input type="hidden" name="panel" value="new-case" /><input type="hidden" name="newCaseStep" value="2" /><div class="case-intake-hero"><div class="case-intake-hero-copy"><div class="case-intake-kicker">Primary intake flow</div><div class="case-intake-title">Start the case with just the signal that matters.</div><div class="case-intake-sub">Client, booking number, reference — đủ để Cargo hiểu mình đang mở case nào. Step sau Đệ sẽ lo supplier, location, owner và suggested defaults.</div><div class="case-intake-meta"><span class="case-intake-chip">Fast setup</span><span class="case-intake-chip">Context-aware next step</span><span class="case-intake-chip">Less cleanup after create</span></div></div><div class="case-intake-sidecard"><div class="label">What happens next</div><div class="case-intake-side-title">Step 2 auto-suggests the rest</div><div class="field-help">Partner, location, owner, country/city, and review context will be pre-shaped from master data when possible.</div></div></div><div class="card case-intake-card"><div class="section-title"><h2>Core intake</h2><span class="sub">Ba field này là identity của case — nên nhìn phải rõ, không được cảm giác form tạm bợ.</span></div><div class="case-intake-grid">${baseFields}</div></div><div class="drawer-foot drawer-foot-intake"><a class="nav-item" href="/">Cancel</a><div class="drawer-foot-actions"><div class="field-help">Next: suggested defaults + operational context</div><button type="submit">Continue to review</button></div></div></form>` : `<form method="POST" action="/board/new-case/create" class="drawer-body drawer-body-intake"><input type="hidden" name="section" value="operations" /><input type="hidden" name="panel" value="new-case" /><div class="case-intake-hero case-intake-hero-compact"><div class="case-intake-hero-copy"><div class="case-intake-kicker">Context-aware setup</div><div class="case-intake-title">Turn raw intake into a usable case.</div><div class="case-intake-sub">Dùng master data đã import để tạo case sạch, ít gõ tay, ít phải sửa lại sau khi lên board.</div></div><div class="case-intake-sidecard"><div class="label">Goal</div><div class="case-intake-side-title">Make the form feel like it understands the case</div><div class="field-help">Suggested defaults, partner-aware location logic, and review context all live here.</div></div></div><div class="card case-intake-card"><div class="section-title"><h2>Core case info</h2><span class="sub">Phần này quyết định case được tạo đúng hay không.</span></div><div class="case-intake-grid">${baseFields}</div></div>${detailFields}<div class="drawer-section case-review-section"><div class="label">Ready to create</div><div class="case-ready-shell ${readinessTone}"><div class="case-ready-main"><div><div class="case-ready-title">${esc(values.bookingNumber || 'New booking')}</div><div class="case-ready-sub">${esc((clients.find((client) => client.id === values.clientId)?.name) || 'No client selected')}</div></div><div class="case-ready-meter"><span>${esc(readyCount)}/6</span><strong>${readinessTone === 'ready' ? 'Ready' : readinessTone === 'warm' ? 'Almost there' : 'Needs setup'}</strong></div></div><div class="preview-card case-preview-card"><div class="people-name">Case snapshot</div><div class="people-meta">${esc([reviewSupplier, reviewLocation, values.country || selectedClient?.country, values.city].filter(Boolean).join(' · ') || 'Context still light')}</div><div class="preview-sample">${esc([values.inspectionDateLast, pooledUsers.get(values.coordinatorUserId)?.fullName, pooledUsers.get(values.currentOwnerUserId)?.fullName, inspectors.find((inspector) => inspector.id === values.leadInspectorId)?.fullName].filter(Boolean).join(' · ') || 'Add owner / inspector / date if you want a cleaner launch')}</div></div><div class="case-ready-grid">${readinessItems.map((item) => `<div class="case-ready-item ${item.ready ? 'is-ready' : 'is-missing'}"><div class="case-ready-item-label">${esc(item.label)}</div><div class="case-ready-item-value">${esc(item.value || (item.ready ? 'Ready' : 'Missing'))}</div><div class="case-ready-item-state">${item.ready ? 'Ready' : 'Missing'}</div></div>`).join('')}</div></div></div><div class="drawer-foot drawer-foot-intake drawer-foot-sticky"><a class="nav-item" href="/?section=operations&panel=new-case&newCaseStep=1&clientId=${encodeURIComponent(values.clientId || '')}&bookingNumber=${encodeURIComponent(values.bookingNumber || '')}&referenceNo=${encodeURIComponent(values.referenceNo || '')}&partnerId=${encodeURIComponent(values.partnerId || '')}&locationId=${encodeURIComponent(values.locationId || '')}&supplierName=${encodeURIComponent(values.supplierName || '')}">Back</a><div class="drawer-foot-actions drawer-foot-actions-sticky"><div><div class="field-help">Ready when client + booking identity + context feel right.</div><div class="drawer-foot-status">${esc(readyCount)}/6 readiness signals in place</div></div><button type="submit">Create case now</button></div></div></form>`}</aside>`;
}


function renderMasterDataAdminDrawer(state = {}) {
  if (!state.open) return '';
  const kind = state.kind || 'clients';
  const isClients = kind === 'clients';
  const rows = isClients ? (state.clients || []) : (state.inspectors || []);
  const clientPartners = state.clientPartners || [];
  const clientLocations = state.clientLocations || [];
  const createForm = isClients
    ? `<form method="POST" action="/master-data/client/create" class="drawer-section" data-master-data-form><input type="hidden" name="returnTo" value="${esc(state.returnTo || '')}" /><div class="label">Create client</div><div class="type-grid"><label class="field-stack"><div class="label">Code</div><input name="code" placeholder="C002" /></label><label class="field-stack"><div class="label">Name</div><input name="name" placeholder="New client" required /></label><label class="field-stack"><div class="label">Country</div><input name="country" placeholder="Vietnam" /></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label></div><div class="type-grid"><label class="field-stack"><div class="label">Contact name</div><input name="contactName" placeholder="Optional" /></label><label class="field-stack"><div class="label">Contact email</div><input name="contactEmail" placeholder="Optional" /></label><label class="field-stack"><div class="label">Phone</div><input name="contactPhone" placeholder="Optional" /></label></div><div class="drawer-foot"><div class="muted" data-master-data-status>Ready</div><div class="drawer-foot-actions"><a class="nav-item" href="${esc(state.returnTo || '/?section=operations')}">Cancel</a><button type="submit">Create client</button></div></div></form>`
    : `<form method="POST" action="/master-data/inspector/create" class="drawer-section" data-master-data-form><div class="label">Create inspector</div><div class="type-grid"><label class="field-stack"><div class="label">Code</div><input name="code" placeholder="INS-002" /></label><label class="field-stack"><div class="label">Full name</div><input name="fullName" placeholder="Inspector name" required /></label><label class="field-stack"><div class="label">Type</div><select name="inspectorType"><option value="INSPECTOR">INSPECTOR</option><option value="AGENT">AGENT</option><option value="FREELANCER">FREELANCER</option><option value="PARTNER">PARTNER</option></select></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label></div><div class="type-grid"><label class="field-stack"><div class="label">Country</div><input name="country" placeholder="Vietnam" /></label><label class="field-stack"><div class="label">City</div><input name="city" placeholder="HCMC" /></label><label class="field-stack"><div class="label">Email</div><input name="email" placeholder="Optional" /></label><label class="field-stack"><div class="label">Phone</div><input name="phone" placeholder="Optional" /></label><label class="field-stack"><div class="label">Availability</div><select name="availabilityStatus"><option value="">—</option><option value="AVAILABLE">AVAILABLE</option><option value="BUSY">BUSY</option><option value="UNAVAILABLE">UNAVAILABLE</option></select></label></div><div class="drawer-foot"><div class="muted" data-master-data-status>Ready</div><div class="drawer-foot-actions"><a class="nav-item" href="/?section=operations">Cancel</a><button type="submit">Create inspector</button></div></div></form>`;
  const searchBar = `<div class="drawer-section"><div class="label">Search</div><input data-master-data-search placeholder="${isClients ? 'Search clients by name, code, contact…' : 'Search inspectors by name, code, type…'}" /></div>`;
  const listHtml = isClients
    ? rows.map((item) => {
        const partners = clientPartners.filter((row) => row.clientId === item.id);
        const locations = clientLocations.filter((row) => row.clientId === item.id);
        return `<div class="workspace-history-item" data-master-data-item data-searchable="${esc([item.name, item.code, item.country, item.contactName, item.contactEmail].filter(Boolean).join(' ').toLowerCase())}"><form method="POST" action="/master-data/client/update" data-master-data-form><input type="hidden" name="clientId" value="${esc(item.id)}" /><div class="workspace-history-top"><strong>${esc(item.name)}</strong><span class="workspace-history-time">${esc(item.status || '—')}</span></div><div class="type-grid"><label class="field-stack"><div class="label">Code</div><input name="code" value="${esc(item.code || '')}" /></label><label class="field-stack"><div class="label">Name</div><input name="name" value="${esc(item.name || '')}" required /></label><label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(item.country || '')}" /></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE" ${item.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option><option value="INACTIVE" ${item.status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option></select></label></div><div class="type-grid"><label class="field-stack"><div class="label">Contact name</div><input name="contactName" value="${esc(item.contactName || '')}" /></label><label class="field-stack"><div class="label">Contact email</div><input name="contactEmail" value="${esc(item.contactEmail || '')}" /></label><label class="field-stack"><div class="label">Phone</div><input name="contactPhone" value="${esc(item.contactPhone || '')}" /></label></div><div class="drawer-foot"><div class="muted" data-master-data-status>Ready</div><div class="drawer-foot-actions"><button type="submit">Save client</button><button type="submit" formaction="/master-data/client/archive" class="button-chip-warn" data-master-data-archive>Archive</button></div></div></form><div class="drawer-section"><div class="section-title"><h3>Supplier / FF contacts</h3><span class="muted">${esc(partners.length)}</span></div><form method="POST" action="/master-data/client-partner/create" class="detail-form-card section-tight" data-master-data-form><input type="hidden" name="clientId" value="${esc(item.id)}" /><div class="type-grid"><label class="field-stack"><div class="label">Type</div><select name="partnerType"><option value="SUPPLIER">SUPPLIER</option><option value="FREIGHT_FORWARDER">FREIGHT_FORWARDER</option></select></label><label class="field-stack"><div class="label">Company name</div><input name="companyName" placeholder="Supplier / FF name" required /></label><label class="field-stack"><div class="label">Contact person</div><input name="contactPerson" placeholder="Optional" /></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label></div><div class="type-grid"><label class="field-stack"><div class="label">Phone</div><input name="phone" /></label><label class="field-stack"><div class="label">Email</div><input name="email" /></label><label class="field-stack"><div class="label">Country</div><input name="country" /></label><label class="field-stack"><div class="label">City</div><input name="city" /></label></div><label class="field-stack"><div class="label">Address</div><input name="address" /></label><label class="field-stack"><div class="label">Notes</div><textarea name="notes"></textarea></label><div class="drawer-foot"><div class="muted" data-master-data-status>Ready</div><div class="drawer-foot-actions"><button type="submit">Add partner</button></div></div></form><div class="workspace-history-list">${partners.map((partner) => `<form method="POST" action="/master-data/client-partner/update" class="detail-form-card section-tight" data-master-data-form><input type="hidden" name="partnerId" value="${esc(partner.id)}" /><input type="hidden" name="clientId" value="${esc(item.id)}" /><div class="workspace-history-top"><strong>${esc(partner.companyName)}</strong><span class="workspace-history-time">${esc(partner.partnerType)}</span></div><div class="type-grid"><label class="field-stack"><div class="label">Type</div><select name="partnerType"><option value="SUPPLIER" ${partner.partnerType === 'SUPPLIER' ? 'selected' : ''}>SUPPLIER</option><option value="FREIGHT_FORWARDER" ${partner.partnerType === 'FREIGHT_FORWARDER' ? 'selected' : ''}>FREIGHT_FORWARDER</option></select></label><label class="field-stack"><div class="label">Company name</div><input name="companyName" value="${esc(partner.companyName || '')}" required /></label><label class="field-stack"><div class="label">Contact person</div><input name="contactPerson" value="${esc(partner.contactPerson || '')}" /></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE" ${partner.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option><option value="INACTIVE" ${partner.status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option></select></label></div><div class="type-grid"><label class="field-stack"><div class="label">Phone</div><input name="phone" value="${esc(partner.phone || '')}" /></label><label class="field-stack"><div class="label">Email</div><input name="email" value="${esc(partner.email || '')}" /></label><label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(partner.country || '')}" /></label><label class="field-stack"><div class="label">City</div><input name="city" value="${esc(partner.city || '')}" /></label></div><label class="field-stack"><div class="label">Address</div><input name="address" value="${esc(partner.address || '')}" /></label><label class="field-stack"><div class="label">Notes</div><textarea name="notes">${esc(partner.notes || '')}</textarea></label><div class="drawer-foot"><div class="muted" data-master-data-status>Ready</div><div class="drawer-foot-actions"><button type="submit">Save partner</button></div></div></form>`).join('') || '<div class="muted">No partner records yet.</div>'}</div></div><div class="drawer-section"><div class="section-title"><h3>Locations</h3><span class="muted">${esc(locations.length)}</span></div><form method="POST" action="/master-data/client-location/create" class="detail-form-card section-tight" data-master-data-form><input type="hidden" name="clientId" value="${esc(item.id)}" /><div class="type-grid"><label class="field-stack"><div class="label">Type</div><select name="locationType"><option value="FACTORY">FACTORY</option><option value="FACTORY_WAREHOUSE">FACTORY_WAREHOUSE</option><option value="CFS">CFS</option></select></label><label class="field-stack"><div class="label">Location name</div><input name="locationName" required /></label><label class="field-stack"><div class="label">Link partner</div><select name="partnerId"><option value="">No linked partner</option>${partners.map((partner) => `<option value="${esc(partner.id)}">${esc(partner.companyName)}</option>`).join('')}</select></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label></div><div class="type-grid"><label class="field-stack"><div class="label">Person in charge</div><input name="personInCharge" /></label><label class="field-stack"><div class="label">Phone</div><input name="phone" /></label><label class="field-stack"><div class="label">Email</div><input name="email" /></label><label class="field-stack"><div class="label">Country</div><input name="country" /></label><label class="field-stack"><div class="label">City</div><input name="city" /></label></div><label class="field-stack"><div class="label">Address</div><input name="address" /></label><label class="field-stack"><div class="label">Notes</div><textarea name="notes"></textarea></label><div class="drawer-foot"><div class="muted" data-master-data-status>Ready</div><div class="drawer-foot-actions"><button type="submit">Add location</button></div></div></form><div class="workspace-history-list">${locations.map((location) => `<form method="POST" action="/master-data/client-location/update" class="detail-form-card section-tight" data-master-data-form><input type="hidden" name="locationId" value="${esc(location.id)}" /><input type="hidden" name="clientId" value="${esc(item.id)}" /><div class="workspace-history-top"><strong>${esc(location.locationName)}</strong><span class="workspace-history-time">${esc(location.locationType)}</span></div><div class="type-grid"><label class="field-stack"><div class="label">Type</div><select name="locationType"><option value="FACTORY" ${location.locationType === 'FACTORY' ? 'selected' : ''}>FACTORY</option><option value="FACTORY_WAREHOUSE" ${location.locationType === 'FACTORY_WAREHOUSE' ? 'selected' : ''}>FACTORY_WAREHOUSE</option><option value="CFS" ${location.locationType === 'CFS' ? 'selected' : ''}>CFS</option></select></label><label class="field-stack"><div class="label">Location name</div><input name="locationName" value="${esc(location.locationName || '')}" required /></label><label class="field-stack"><div class="label">Link partner</div><select name="partnerId"><option value="">No linked partner</option>${partners.map((partner) => `<option value="${esc(partner.id)}" ${location.partnerId === partner.id ? 'selected' : ''}>${esc(partner.companyName)}</option>`).join('')}</select></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE" ${location.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option><option value="INACTIVE" ${location.status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option></select></label></div><div class="type-grid"><label class="field-stack"><div class="label">Person in charge</div><input name="personInCharge" value="${esc(location.personInCharge || '')}" /></label><label class="field-stack"><div class="label">Phone</div><input name="phone" value="${esc(location.phone || '')}" /></label><label class="field-stack"><div class="label">Email</div><input name="email" value="${esc(location.email || '')}" /></label><label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(location.country || '')}" /></label><label class="field-stack"><div class="label">City</div><input name="city" value="${esc(location.city || '')}" /></label></div><label class="field-stack"><div class="label">Address</div><input name="address" value="${esc(location.address || '')}" /></label><label class="field-stack"><div class="label">Notes</div><textarea name="notes">${esc(location.notes || '')}</textarea></label><div class="drawer-foot"><div class="muted" data-master-data-status>Ready</div><div class="drawer-foot-actions"><button type="submit">Save location</button></div></div></form>`).join('') || '<div class="muted">No location records yet.</div>'}</div></div></div>`;
      }).join('')
    : rows.map((item) => `<form method="POST" action="/master-data/inspector/update" class="workspace-history-item" data-master-data-form data-master-data-item data-searchable="${esc([item.fullName, item.code, item.inspectorType, item.country, item.city, item.email, item.phone, item.availabilityStatus].filter(Boolean).join(' ').toLowerCase())}"><input type="hidden" name="inspectorId" value="${esc(item.id)}" /><div class="workspace-history-top"><strong>${esc(item.fullName)}</strong><span class="workspace-history-time">${esc(item.status || '—')}</span></div><div class="type-grid"><label class="field-stack"><div class="label">Code</div><input name="code" value="${esc(item.code || '')}" /></label><label class="field-stack"><div class="label">Full name</div><input name="fullName" value="${esc(item.fullName || '')}" required /></label><label class="field-stack"><div class="label">Type</div><select name="inspectorType"><option value="INSPECTOR" ${item.inspectorType === 'INSPECTOR' ? 'selected' : ''}>INSPECTOR</option><option value="AGENT" ${item.inspectorType === 'AGENT' ? 'selected' : ''}>AGENT</option><option value="FREELANCER" ${item.inspectorType === 'FREELANCER' ? 'selected' : ''}>FREELANCER</option><option value="PARTNER" ${item.inspectorType === 'PARTNER' ? 'selected' : ''}>PARTNER</option></select></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE" ${item.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option><option value="INACTIVE" ${item.status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option></select></label><label class="field-stack"><div class="label">Availability</div><select name="availabilityStatus"><option value="" ${!item.availabilityStatus ? 'selected' : ''}>—</option><option value="AVAILABLE" ${item.availabilityStatus === 'AVAILABLE' ? 'selected' : ''}>AVAILABLE</option><option value="BUSY" ${item.availabilityStatus === 'BUSY' ? 'selected' : ''}>BUSY</option><option value="UNAVAILABLE" ${item.availabilityStatus === 'UNAVAILABLE' ? 'selected' : ''}>UNAVAILABLE</option></select></label></div><div class="type-grid"><label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(item.country || '')}" /></label><label class="field-stack"><div class="label">City</div><input name="city" value="${esc(item.city || '')}" /></label><label class="field-stack"><div class="label">Email</div><input name="email" value="${esc(item.email || '')}" /></label><label class="field-stack"><div class="label">Phone</div><input name="phone" value="${esc(item.phone || '')}" /></label></div><div class="drawer-foot"><div class="muted" data-master-data-status>Ready</div><div class="drawer-foot-actions"><button type="submit">Save</button><button type="submit" formaction="/master-data/inspector/archive" class="button-chip-warn" data-master-data-archive>Archive</button></div></div></form>`).join('');
  return `<div class="drawer-backdrop"></div><aside class="drawer drawer-wide"><div class="drawer-head"><div><h2>${isClients ? 'Clients admin' : 'Inspectors admin'}</h2><div class="muted">Manage master data so operators can choose instead of typing raw values.</div></div><a class="drawer-close" href="/?section=operations">✕</a></div><div class="drawer-body">${createForm}${searchBar}<div class="drawer-section"><div class="label">Existing ${isClients ? 'clients' : 'inspectors'}</div><div class="field-help">Current master data available for selection in operational forms.</div><div class="workspace-history-list">${listHtml || '<div class="muted">No records yet.</div>'}</div></div></div></aside>`;
}

function renderWorkspaceAdminDrawer(state = {}) {
  if (!state.open) return '';
  const groups = state.groups || [];
  const clients = state.clients || [];
  const history = state.history || [];
  const assignedClientIds = new Set(groups.flatMap((group) => group.clientIds || []));
  const availableClients = clients.filter((client) => !assignedClientIds.has(client.id));
  const historyHtml = history.length
    ? history.map((item) => {
        const actor = item.actor?.fullName || item.actor?.email || item.actorUserId || 'System';
        const label = item.action === 'WORKSPACE_MENU_UPDATED' ? 'Workspace menu updated' : 'Favorites updated';
        const changedGroups = Array.isArray(item.newData?.groups) ? item.newData.groups.length : null;
        const changedPins = Array.isArray(item.newData?.pins) ? item.newData.pins.length : null;
        const summary = changedGroups !== null ? `${changedGroups} group(s)` : changedPins !== null ? `${changedPins} pinned client(s)` : item.entityId;
        return `<div class="workspace-history-item"><div class="workspace-history-top"><strong>${esc(label)}</strong><span class="workspace-history-time">${esc(new Date(item.createdAt).toLocaleString('vi-VN'))}</span></div><div class="workspace-history-meta">${esc(actor)} · ${esc(summary)}</div></div>`;
      }).join('')
    : '<div class="muted">Chưa có lịch sử thay đổi.</div>';
  return `<div class="drawer-backdrop"></div><aside class="drawer drawer-wide"><div class="drawer-head"><div><h2>Workspace menu admin</h2><div class="muted">Create groups, move clients between groups, tune colors, and drag to reorder the workspace menu.</div></div><a class="drawer-close" href="/?section=operations">✕</a></div><form method="POST" action="/workspace-menu/save" class="drawer-body" id="workspace-admin-form"><div class="drawer-section"><div class="label">Workspace groups</div><div class="field-help">Drag cards to reorder. Use the client mover to shift clients between groups before saving.</div><div id="workspace-admin-list" class="workspace-admin-list">${groups.map((group, index) => `<div class="workspace-admin-group" draggable="true" data-workspace-group-card data-group-id="${esc(group.id || `group-${index + 1}`)}"><input type="hidden" name="groupIds" value="${esc(group.id || `group-${index + 1}`)}" /><div class="workspace-admin-group-head"><span class="workspace-admin-drag">⋮⋮</span><span class="workspace-admin-swatch" style="background:${esc(group.color || '#60a5fa')}"></span><div><div class="people-name">${esc(group.label || `Workspace ${index + 1}`)}</div><div class="people-meta"><span data-client-count>${esc((group.clientIds || []).length)}</span> assigned client(s)</div></div><div class="workspace-admin-actions"><button type="button" class="workspace-order-btn" data-workspace-move="up" ${index <= 0 ? 'disabled' : ''}>↑</button><button type="button" class="workspace-order-btn" data-workspace-move="down" ${index >= groups.length - 1 ? 'disabled' : ''}>↓</button><label class="workspace-delete-chip"><input type="checkbox" name="deleteGroupIds" value="${esc(group.id || `group-${index + 1}`)}" />Delete</label></div></div><label class="field-stack"><div class="label">Group name</div><input name="groupLabels" value="${esc(group.label || '')}" placeholder="Asia" /></label><label class="field-stack"><div class="label">Color</div><input name="groupColors" value="${esc(group.color || '')}" placeholder="#60a5fa" /></label><div class="field-stack"><div class="label">Clients</div><div class="workspace-client-mover">${clients.map((client) => {
    const checked = (group.clientIds || []).includes(client.id);
    const options = groups.map((g) => `<option value="${esc(g.id)}" ${g.id === group.id ? 'selected' : ''}>${esc(g.label || g.id)}</option>`).join('');
    return `<div class="workspace-client-row ${checked ? 'active' : ''}" draggable="true" data-client-id="${esc(client.id)}"><label class="column-chip workspace-client-chip"><span class="workspace-client-drag">⋮⋮</span><input type="checkbox" name="groupClients:${esc(group.id || `group-${index + 1}`)}" value="${esc(client.id)}" ${checked ? 'checked' : ''} />${esc(client.name)}</label><select class="workspace-client-target" data-client-target="${esc(client.id)}"><option value="">Move to…</option>${options}</select></div>`;
  }).join('')}</div></div></div>`).join('') || '<div class="muted">No workspace groups yet.</div>'}</div></div><div class="drawer-section"><div class="label">Add workspace</div><div class="type-grid"><label class="field-stack"><div class="label">New workspace name</div><input name="newGroupLabel" placeholder="e.g. Asia" /></label><label class="field-stack"><div class="label">Color</div><input name="newGroupColor" placeholder="#60a5fa" /></label></div><div class="field-stack"><div class="label">Seed with clients</div><div class="scope-grid">${availableClients.map((client) => `<label class="column-chip"><input type="checkbox" name="newGroupClients" value="${esc(client.id)}" />${esc(client.name)}</label>`).join('') || '<div class="muted">All clients already assigned</div>'}</div></div></div><div class="drawer-section"><div class="label">Lịch sử thay đổi</div><div class="field-help">Các thay đổi gần đây của workspace menu và favorites.</div><div class="workspace-history-list">${historyHtml}</div></div><div class="drawer-foot"><div class="muted" id="workspace-admin-status">Drag to reorder. Save commits changes.</div><div class="drawer-foot-actions"><a class="nav-item" href="/?section=operations">Cancel</a><button type="submit" id="workspace-admin-save">Save workspace menu</button></div></div></form><div id="workspace-admin-toast" class="workspace-toast" hidden></div></aside>`;
}

function renderManageColumnsDrawer(state = {}) {
  if (!state.open) return '';
  const section = state.section || 'views';
  const items = state.items || [];
  const search = String(state.search || '').toLowerCase();
  const layer = state.layer || 'ALL';
  const type = state.type || 'ALL';
  const visibleOnly = Boolean(state.visibleOnly);
  const hiddenOnly = Boolean(state.hiddenOnly);
  const visibleKeysOrdered = state.visibleKeysOrdered || items.filter((item) => item.visible).map((item) => item.key);
  const filtered = items.filter((item) => {
    if (search && !(`${item.label} ${item.key} ${item.type} ${item.layer}`.toLowerCase().includes(search))) return false;
    if (layer !== 'ALL' && item.layer !== layer) return false;
    if (type !== 'ALL' && item.type !== type) return false;
    if (visibleOnly && !item.visible) return false;
    if (hiddenOnly && item.visible) return false;
    return true;
  });
  const visibleItems = filtered.filter((item) => item.visible);
  const hiddenItems = filtered.filter((item) => !item.visible);
  const tone = (layerKey) => layerKey === 'CUSTOM' ? 'blue' : layerKey === 'DERIVED' ? 'amber' : 'slate';
  const rowHtml = (item, section = 'visible') => {
    const currentIndex = visibleKeysOrdered.indexOf(item.key);
    return `<div class="manage-column-row"><div class="manage-column-main"><div class="people-name">${esc(item.label)}</div><div class="people-meta">${esc(item.key)}</div><div class="chip-row"><span class="signal ${tone(item.layer)}">${esc(item.layer)}</span><span class="signal slate">${esc(item.type)}</span><span class="signal slate">${esc(item.scopeLabel || 'Always available')}</span></div></div><div class="manage-column-actions">${item.layer === 'CUSTOM' ? `<a class="column-chip" href="/?panel=edit-column&editColumnKey=${encodeURIComponent(item.key)}">Edit</a><form method="POST" action="/board/columns/archive" class="inline-form"><input type="hidden" name="columnKey" value="${esc(item.key)}" /><button type="submit" class="column-chip button-chip-warn">Archive</button></form>` : ''}<label class="column-chip"><input type="checkbox" name="visibleKeys" value="${esc(item.key)}" ${item.visible ? 'checked' : ''} />Visible</label>${section === 'visible' ? `<div class="reorder-controls"><button name="move" value="${esc(item.key)}:up" ${currentIndex <= 0 ? 'disabled' : ''}>↑</button><button name="move" value="${esc(item.key)}:down" ${currentIndex === -1 || currentIndex >= visibleKeysOrdered.length - 1 ? 'disabled' : ''}>↓</button></div>` : ''}</div></div>`;
  };
  return `<div class="drawer-backdrop"></div><aside class="drawer"><div class="drawer-head"><div><h2>Manage columns</h2><div class="muted">Browse columns first, then fine-tune visibility and order.</div></div><a class="drawer-close" href="/?section=${encodeURIComponent(section)}">✕</a></div><form method="GET" action="/" class="drawer-body"><input type="hidden" name="section" value="${esc(section)}" /><input type="hidden" name="panel" value="manage-columns" /><input type="hidden" name="applyColumnVisibility" value="true" />${visibleKeysOrdered.map((key) => `<input type="hidden" name="visibleKeys" value="${esc(key)}" />`).join('')}<div class="drawer-section"><div class="label">Browse columns</div><div class="field-help">Filter first, then use visibility + reorder on the subset you care about.</div><input name="columnSearch" value="${esc(state.search || '')}" placeholder="Search columns..." /><div class="type-grid"><label class="field-stack"><div class="label">Layer</div><select name="columnLayer"><option value="ALL" ${layer === 'ALL' ? 'selected' : ''}>All layers</option><option value="CORE" ${layer === 'CORE' ? 'selected' : ''}>Core</option><option value="CUSTOM" ${layer === 'CUSTOM' ? 'selected' : ''}>Custom</option><option value="DERIVED" ${layer === 'DERIVED' ? 'selected' : ''}>Derived</option></select></label><label class="field-stack"><div class="label">Type</div><select name="columnTypeFilter"><option value="ALL" ${type === 'ALL' ? 'selected' : ''}>All types</option><option value="TEXT" ${type === 'TEXT' ? 'selected' : ''}>Text</option><option value="LONG_TEXT" ${type === 'LONG_TEXT' ? 'selected' : ''}>Long text</option><option value="SINGLE_SELECT" ${type === 'SINGLE_SELECT' ? 'selected' : ''}>Single select</option><option value="DATE" ${type === 'DATE' ? 'selected' : ''}>Date</option><option value="FILES" ${type === 'FILES' ? 'selected' : ''}>Files</option><option value="PERSON" ${type === 'PERSON' ? 'selected' : ''}>Person</option></select></label></div><div class="scope-grid"><label class="column-chip"><input type="checkbox" name="visibleOnly" value="true" ${visibleOnly ? 'checked' : ''} />Visible only</label><label class="column-chip"><input type="checkbox" name="hiddenOnly" value="true" ${hiddenOnly ? 'checked' : ''} />Hidden only</label></div><button type="submit">Refresh list</button></div><div class="drawer-section"><div class="section-title"><h3>Visible columns</h3><span class="muted">${esc(visibleItems.length)}</span></div><div class="field-help">These are currently shown on the board. Reorder only after narrowing the list.</div>${visibleItems.length ? visibleItems.sort((a, b) => visibleKeysOrdered.indexOf(a.key) - visibleKeysOrdered.indexOf(b.key)).map((item) => rowHtml(item, 'visible')).join('') : '<div class="muted">No visible columns match current filters.</div>'}</div><div class="drawer-section"><div class="section-title"><h3>Hidden columns</h3><span class="muted">${esc(hiddenItems.length)}</span></div><div class="field-help">Turn visibility back on here without leaving the drawer.</div>${hiddenItems.length ? hiddenItems.map((item) => rowHtml(item, 'hidden')).join('') : '<div class="muted">No hidden columns match current filters.</div>'}</div><div class="drawer-foot"><a class="nav-item" href="/?section=${encodeURIComponent(section)}">Done</a><button type="submit">Apply visibility</button></div></form></aside>`;
}

function renderAddColumnDrawer(columnBuilder = {}) {
  if (!columnBuilder.open) return '';
  const section = columnBuilder.section || 'views';
  const mode = columnBuilder.mode || 'create';
  const values = columnBuilder.values || {};
  const errors = columnBuilder.errors || {};
  const selectedType = values.type || 'TEXT';
  const selectedScope = values.scope || 'GLOBAL';
  const typeOptions = [
    ['TEXT', 'Text', 'Freeform short text'],
    ['LONG_TEXT', 'Long text', 'Detailed notes or commentary'],
    ['SINGLE_SELECT', 'Single select', 'One value from a defined set'],
    ['DATE', 'Date', 'Deadlines and dated checkpoints'],
    ['FILES', 'Files', 'Supporting docs or references'],
    ['PERSON', 'Person', 'Flexible owner-like assignment'],
  ];
  const clients = columnBuilder.clients || [];
  const requestTypes = columnBuilder.requestTypes || [];
  const selectedClientIds = new Set(values.clientIds || []);
  const selectedRequestTypes = new Set(values.requestTypes || []);
  const scopeNeedsClients = selectedScope === 'CLIENT' || selectedScope === 'CLIENT_AND_REQUEST_TYPE';
  const scopeNeedsRequestTypes = selectedScope === 'REQUEST_TYPE' || selectedScope === 'CLIENT_AND_REQUEST_TYPE';
  const warningHtml = (columnBuilder.warnings || []).length ? `<div class="drawer-warning">${(columnBuilder.warnings || []).map((item) => `<div>• ${esc(item)}</div>`).join('')}</div>` : '';
  const errorFor = (key) => errors[key] ? `<div class="field-error">${esc(Array.isArray(errors[key]) ? errors[key].join(' ') : errors[key])}</div>` : '';
  const scopeText = {
    GLOBAL: 'All Operations Board records',
    CLIENT: `${selectedClientIds.size || 0} selected client(s)`,
    REQUEST_TYPE: `${selectedRequestTypes.size || 0} selected request type(s)`,
    CLIENT_AND_REQUEST_TYPE: `${selectedClientIds.size || 0} client(s) + ${selectedRequestTypes.size || 0} request type(s)`,
  }[selectedScope] || selectedScope;
  const previewValue = selectedType === 'FILES' ? '[2 files]' : selectedType === 'PERSON' ? 'AB  Anh Bùi' : selectedType === 'DATE' ? '2026-04-15' : selectedType === 'SINGLE_SELECT' ? 'Waiting client' : 'Sample value';
  return `<div class="drawer-backdrop"></div><aside class="drawer"><div class="drawer-head"><div><h2>${mode === 'edit' ? 'Edit column' : 'Add column'}</h2><div class="muted">${mode === 'edit' ? 'Update this custom column' : 'Create a custom column for the Operations Board'}</div></div><a class="drawer-close" href="/?section=${encodeURIComponent(section)}">✕</a></div><form method="POST" action="${mode === 'edit' ? '/board/columns/update' : '/board/columns/create'}" class="drawer-body">${mode === 'edit' ? `<input type="hidden" name="columnKey" value="${esc(columnBuilder.editColumnKey || values.key || '')}" />` : ''}<div class="drawer-section"><div class="label">Basics</div><div class="type-grid">${typeOptions.map(([value, label, hint]) => `<label class="type-card ${selectedType === value ? 'active' : ''}"><input type="radio" name="type" value="${value}" ${selectedType === value ? 'checked' : ''} ${mode === 'edit' ? 'disabled' : ''} /><div class="people-name">${label}</div><div class="people-meta">${hint}</div></label>`).join('')}</div>${errorFor('type')}<label class="field-stack"><div class="label">Column name</div><input name="name" value="${esc(values.name || '')}" placeholder="Client Documents" />${errorFor('name')}</label><label class="field-stack"><div class="label">Description</div><input name="description" value="${esc(values.description || '')}" placeholder="Optional" /></label><label class="field-stack"><div class="label">Column key</div><input name="key" value="${esc(values.key || '')}" placeholder="auto-generated if blank" ${mode === 'edit' ? 'readonly' : ''} />${errorFor('key')}</label></div><div class="drawer-section"><div class="label">Applies to</div><label class="field-stack"><div class="label">Scope</div><select name="scope"><option value="GLOBAL" ${selectedScope === 'GLOBAL' ? 'selected' : ''}>All records on this board</option><option value="CLIENT" ${selectedScope === 'CLIENT' ? 'selected' : ''}>Only specific clients</option><option value="REQUEST_TYPE" ${selectedScope === 'REQUEST_TYPE' ? 'selected' : ''}>Only specific request types</option><option value="CLIENT_AND_REQUEST_TYPE" ${selectedScope === 'CLIENT_AND_REQUEST_TYPE' ? 'selected' : ''}>Specific clients and request types</option></select><div class="field-help">${esc(scopeText)}</div>${errorFor('scope')}</label>${scopeNeedsClients ? `<label class="field-stack"><div class="label">Clients</div><div class="scope-grid">${clients.map((client) => `<label class="column-chip"><input type="checkbox" name="clientIds" value="${esc(client.id)}" ${selectedClientIds.has(client.id) ? 'checked' : ''} />${esc(client.name)}</label>`).join('') || '<div class="muted">No clients loaded</div>'}</div>${errorFor('appliesTo.clientIds')}</label>` : ''}${scopeNeedsRequestTypes ? `<label class="field-stack"><div class="label">Request types</div><div class="scope-grid">${requestTypes.map((type) => `<label class="column-chip"><input type="checkbox" name="requestTypes" value="${esc(type)}" ${selectedRequestTypes.has(type) ? 'checked' : ''} />${esc(type)}</label>`).join('')}</div>${errorFor('appliesTo.requestTypes')}</label>` : ''}</div><div class="drawer-section"><div class="label">Type settings</div>${selectedType === 'SINGLE_SELECT' ? `<label class="field-stack"><div class="label">Options</div><textarea name="optionsText" placeholder="One option per line">${esc(values.optionsText || '')}</textarea><div class="field-help">Each line becomes one selectable option.</div>${errorFor('settings.options')}</label>` : ''}${selectedType === 'FILES' ? `<label class="field-stack"><div class="label">Allowed files</div><select name="allowedMimeFamily"><option value="ANY" ${(values.allowedMimeFamily || 'ANY') === 'ANY' ? 'selected' : ''}>Any file type</option><option value="IMAGES" ${(values.allowedMimeFamily || '') === 'IMAGES' ? 'selected' : ''}>Images only</option><option value="DOCUMENTS" ${(values.allowedMimeFamily || '') === 'DOCUMENTS' ? 'selected' : ''}>PDFs and documents only</option></select><div class="field-help">Best for supporting documents, not workflow-critical attachments.</div></label><label class="field-stack"><div class="label">Max files per record</div><input name="maxFiles" type="number" min="1" value="${esc(values.maxFiles || '10')}" /></label>` : ''}${selectedType === 'PERSON' ? `<label class="field-stack"><div class="label">Person source</div><select name="personSource"><option value="USERS" ${(values.personSource || 'USERS') === 'USERS' ? 'selected' : ''}>Users</option><option value="INSPECTORS" ${(values.personSource || '') === 'INSPECTORS' ? 'selected' : ''}>Inspectors</option><option value="USERS_AND_INSPECTORS" ${(values.personSource || '') === 'USERS_AND_INSPECTORS' ? 'selected' : ''}>Users and inspectors</option></select><div class="field-help">Use this for flexible assignment fields, not core owners.</div></label>` : ''}${!['SINGLE_SELECT', 'FILES', 'PERSON'].includes(selectedType) ? `<div class="muted">No extra settings for this type in v1.</div>` : ''}</div><div class="drawer-section"><div class="label">Board behavior</div><label class="column-chip"><input type="checkbox" name="defaultVisibility" ${values.defaultVisibility === false ? '' : 'checked'} />Show in default view</label><label class="column-chip"><input type="checkbox" name="filterable" ${values.filterable === false ? '' : 'checked'} />Allow filtering</label><label class="column-chip"><input type="checkbox" name="sortable" ${values.sortable === false ? '' : 'checked'} />Allow sorting</label><label class="column-chip"><input type="checkbox" name="hiddenByDefault" ${values.hiddenByDefault ? 'checked' : ''} />Hidden by default</label></div><div class="drawer-section"><div class="label">Preview</div><div class="preview-card"><div class="people-name">${esc(values.name || 'New column')}</div><div class="people-meta">${esc(scopeText)}</div><div class="preview-sample">${esc(previewValue)}</div></div>${warningHtml}</div><div class="drawer-foot"><a class="nav-item" href="/?section=${encodeURIComponent(section)}">Cancel</a><button type="submit">${mode === 'edit' ? 'Save changes' : 'Create column'}</button></div></form></aside>`;
}

function renderHomePage({ dashboard, queues, inbox, alertSummary, alerts, bookings, paymentRequests, alertFilters, section = 'operations', flash = null, alertId = '', paymentRequestId = '', bookingId = '', columnBuilder = null, manageColumns = null, workspaceAdmin = null, masterDataAdmin = null, newCase = null, customColumns = [], clientBoards = [], workspaceMenu = null, workspaceFavorites = null, inspectors = [], users = [], clientPartners = [], clientLocations = [], embeddedManagement = null, currentUserId = '' }) {
  const af = alertFilters || {};
  const activeSection = section || af.section || 'operations';
  const density = af.density || 'compact';
  const currentView = af.view || 'ops-default';
  const sortKey = af.sort || 'inspectionDate-desc';
  const hiddenColumns = new Set(String(af.columns || '').split(',').map((item) => item.trim()).filter(Boolean));
  const bookingRows = bookings?.data || [];
  const activeClientId = af.clientId || '';
  const inboxRows = inbox?.data || [];

  const requestsByBooking = new Map();
  for (const row of inboxRows) {
    if (!row.bookingJobId) continue;
    if (!requestsByBooking.has(row.bookingJobId)) requestsByBooking.set(row.bookingJobId, []);
    requestsByBooking.get(row.bookingJobId).push(row);
  }

  const pickPrimaryRequest = (rows = []) => {
    if (!rows.length) return null;
    const order = { PENDING_COORDINATOR_REVIEW: 1, PENDING_FINANCE_REVIEW: 2, APPROVED: 3, PAID: 4, REJECTED: 5, DRAFT: 6 };
    return [...rows].sort((a, b) => {
      const oa = order[a.requestStatus] || 99;
      const ob = order[b.requestStatus] || 99;
      if (oa !== ob) return oa - ob;
      return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
    })[0];
  };

  const savedViews = [
    { key: 'ops-default', label: 'Ops default', query: '' },
    { key: 'waiting-info', label: 'Waiting info', query: '?view=waiting-info&density=compact&show=po&show=client&show=supplier&show=coordinator&show=inspector&show=nextAction&show=check' },
    { key: 'evidence-followup', label: 'Evidence follow-up', query: '?view=evidence-followup&density=compact&show=po&show=client&show=raPtOwner&show=evidenceStatus&show=verifycargoStatus&show=lastCheckIn&show=check' },
    { key: 'finance-exceptions', label: 'Finance exceptions', query: '?view=finance-exceptions&alertType=HIGH_FEE&status=OPEN&density=compact&show=po&show=client&show=check' },
    { key: 'minimal', label: 'Minimal', query: '?view=minimal&density=compact&show=po&show=client&show=nextAction&show=check' },
  ];

  const supportedActionsByRow = (row) => {
    const actions = [];
    if (row.requestStatus === 'PENDING_COORDINATOR_REVIEW') actions.push('coordinator-approve-selected', 'coordinator-reject-selected');
    if (row.requestStatus === 'PENDING_FINANCE_REVIEW') actions.push('finance-approve-selected', 'finance-reject-selected');
    if (row.requestStatus === 'APPROVED') actions.push('mark-paid-selected');
    if (row.hasAlerts) actions.push('ack-selected-alerts', 'resolve-selected-alerts', 'dismiss-selected-alerts');
    return actions;
  };

  const stageMeta = {
    INTAKE: { key: 'intake', title: 'New Requests', tone: '#7c3aed', subtitle: 'Fresh cases to book in' },
    WAITING_INFO: { key: 'waiting-info', title: 'Pending Info', tone: '#2563eb', subtitle: 'Waiting on supplier or schedule details' },
    INSPECTION_ACTIVE: { key: 'inspection-active', title: 'In Progress', tone: '#0ea5e9', subtitle: 'Inspector assigned and moving' },
    EVIDENCE_PROCESSING: { key: 'evidence-processing', title: 'Report in Progress', tone: '#ea580c', subtitle: 'Photos in, report pack being finished' },
    FINAL_REVIEW: { key: 'final-review', title: 'Inspected', tone: '#f59e0b', subtitle: 'Inspection done, wrapping the case' },
    COMPLETED: { key: 'completed', title: 'Closed', tone: '#16a34a', subtitle: 'Case fully wrapped' },
  };

  const deriveOperationalStage = (booking) => {
    const stage = booking.caseStage || 'INTAKE';
    const substatus = String(booking.caseSubstatus || '').toUpperCase();
    const evidenceStatus = String(booking.evidenceStatus || '').toUpperCase();
    const verifycargoStatus = String(booking.verifycargoStatus || '').toUpperCase();
    const bookingStatus = String(booking.bookingStatus || '').toUpperCase();

    if (stage === 'COMPLETED' || substatus === 'DONE' || bookingStatus === 'CLOSED') return 'COMPLETED';
    if (stage === 'FINAL_REVIEW') return 'FINAL_REVIEW';
    if (stage === 'EVIDENCE_PROCESSING') return 'EVIDENCE_PROCESSING';
    if (stage === 'INSPECTION_ACTIVE') return 'INSPECTION_ACTIVE';
    if (stage === 'WAITING_INFO') return 'WAITING_INFO';

    if (['READY', 'REVIEWING', 'UPLOADED'].includes(evidenceStatus) || ['IN_PROGRESS', 'COMPLETED'].includes(verifycargoStatus)) return 'EVIDENCE_PROCESSING';
    if (substatus.includes('FINAL') || substatus.includes('REVIEW')) return 'FINAL_REVIEW';
    if (substatus.includes('INSPECTION') || substatus.includes('PHOTO') || bookingStatus.includes('INSPECTION')) return 'INSPECTION_ACTIVE';
    if (substatus.includes('INFO') || substatus.includes('SUPPLIER') || booking.isBlocked) return 'WAITING_INFO';
    return 'INTAKE';
  };

  const deriveCaseReadiness = (booking) => {
    const missing = [];
    if (!booking.supplierName && !booking.partner?.companyName) missing.push('supplier');
    if (!booking.location?.locationName) missing.push('location');
    if (!booking.leadInspector) missing.push('inspector');
    if (!booking.raPtOwner) missing.push('RA/PT');
    if (!booking.chatApp) missing.push('chat app');
    return missing;
  };

  const boardRows = bookingRows.map((booking) => {
    const request = pickPrimaryRequest(requestsByBooking.get(booking.id) || []);
    const alertCount = booking._count?.alerts || 0;
    const missingReadiness = deriveCaseReadiness(booking);
    const operationalStage = deriveOperationalStage(booking);
    const signalBadges = [];
    if (booking.isBlocked) signalBadges.push({ label: 'Blocked', tone: 'red' });
    if (alertCount > 0) signalBadges.push({ label: `${alertCount} alert${alertCount > 1 ? 's' : ''}`, tone: 'red' });
    if (missingReadiness.length) signalBadges.push({ label: `Missing: ${missingReadiness.join(', ')}`, tone: 'amber' });
    if (booking.chatApp) signalBadges.push({ label: booking.chatApp, tone: 'slate' });
    if (booking.evidenceStatus && booking.evidenceStatus !== 'NOT_STARTED') signalBadges.push({ label: booking.evidenceStatus, tone: 'blue' });
    if (booking.verifycargoStatus && booking.verifycargoStatus !== 'NOT_STARTED') signalBadges.push({ label: `VC ${booking.verifycargoStatus}`, tone: 'amber' });
    if (request?.requestStatus === 'DRAFT') signalBadges.push({ label: 'Payment draft', tone: 'amber' });
    if (request?.requestStatus && request.requestStatus !== 'DRAFT') signalBadges.push({ label: `Payment ${request.requestStatus}`, tone: request.requestStatus === 'PAID' ? 'green' : 'slate' });

    const row = {
      bookingId: booking.id,
      paymentRequestId: request?.id || null,
      requestStatus: request?.requestStatus || null,
      href: buildBoardHref('operations', activeClientId, { bookingId: booking.id }),
      poNo: booking.poNumber || '—',
      bookingNumber: booking.bookingNumber || '—',
      clientId: booking.client?.id || '',
      clientName: booking.client?.name || '—',
      supplierName: booking.partner?.companyName || booking.supplierName || '—',
      partnerName: booking.partner?.companyName || '—',
      partnerContact: booking.partner?.contactPerson || '—',
      locationName: booking.location?.locationName || '—',
      locationType: booking.location?.locationType || '—',
      shipmentType: booking.shipmentType || '—',
      findingStatus: booking.findingStatus || 'NO',
      poStatus: booking.poStatus || 'NEW ASSIGNMENT',
      containerStatus: booking.containerStatus || 'Pending Loading',
      bookingDate: booking.bookingDate || null,
      cargoReadyDate: booking.cargoReadyDate || null,
      country: booking.country || booking.location?.country || '—',
      city: booking.city || booking.location?.city || '—',
      containerLoadingDate: booking.containerLoadingDate || null,
      etdAt: booking.etdAt || null,
      coordinatorName: booking.coordinator?.fullName || '—',
      coordinatorUserId: booking.coordinator?.id || null,
      inspectorName: booking.leadInspector?.fullName || '—',
      leadInspectorId: booking.leadInspector?.id || null,
      raPtOwnerName: booking.raPtOwner?.fullName || '—',
      raPtOwnerUserId: booking.raPtOwner?.id || null,
      currentOwnerUserId: booking.currentOwner?.id || null,
      inspectionDate: booking.inspectionDateLast || null,
      containerNumber: booking.containers?.[0]?.containerNumber || '—',
      invoiceNumber: booking.invoiceNumber || '—',
      sealNumber: booking.sealNumber || '—',
      otDuration: booking.otDuration || '—',
      canInspectWithoutLots: Boolean(booking.canInspectWithoutLots),
      requestCertificates: Boolean(booking.requestCertificates),
      certificateRequested: Boolean(booking.certificateRequested),
      certificateReceived: Boolean(booking.certificateReceived),
      certificateVerified: Boolean(booking.certificateVerified),
      documentCategory: booking.documentCategory || '—',
      lotsText: booking.lotsText || '—',
      documentsText: booking.documentsText || '—',
      tlcText: booking.tlcText || '—',
      pspiText: booking.pspiText || '—',
      formattedDataText: booking.formattedDataText || '—',
      reportCaptured: Boolean(booking.reportCaptured),
      chatApp: booking.chatApp || '—',
      evidenceStatus: booking.evidenceStatus || '—',
      verifycargoStatus: booking.verifycargoStatus || '—',
      reportStatus: (booking.reportAssets?.length || 0) > 0 ? 'Done' : booking.reportCaptured ? 'Done' : 'Pending',
      nextAction: booking.nextAction || booking.caseSubstatus || '—',
      lastCheckIn: booking.lastCheckInAt || booking.updatedAt || null,
      checkText: booking.blockedReason || (alertCount ? `${alertCount} open alert(s)` : missingReadiness.length ? `Missing ${missingReadiness.join(', ')}` : (booking.location?.locationName ? `Location: ${booking.location.locationName}` : '—')),
      hasAlerts: alertCount > 0,
      topAlertId: null,
      signalBadges,
      caseStage: operationalStage,
      caseSubstatus: booking.caseSubstatus || 'NEW_REQUEST',
      customFields: booking.customFields && typeof booking.customFields === 'object' ? { ...booking.customFields } : {},
      readinessGaps: missingReadiness,
      paymentSummary: request?.requestStatus || null,
    };
    row.supportedActions = supportedActionsByRow(row);
    return row;
  });

  const searchableRows = activeClientId
    ? boardRows.filter((row) => {
        const source = bookingRows.find((booking) => booking.id === row.bookingId);
        const rowClientId = source?.client?.id || 'unassigned';
        return rowClientId === activeClientId;
      })
    : boardRows;
  const sorters = {
    'inspectionDate-desc': (a, b) => new Date(b.inspectionDate || 0).getTime() - new Date(a.inspectionDate || 0).getTime(),
    'inspectionDate-asc': (a, b) => new Date(a.inspectionDate || 0).getTime() - new Date(b.inspectionDate || 0).getTime(),
    'lastCheckIn-desc': (a, b) => new Date(b.lastCheckIn || 0).getTime() - new Date(a.lastCheckIn || 0).getTime(),
    'client-asc': (a, b) => String(a.clientName || '').localeCompare(String(b.clientName || '')),
    'status-asc': (a, b) => String(a.caseSubstatus || '').localeCompare(String(b.caseSubstatus || '')),
  };
  const sortedRows = [...searchableRows].sort(sorters[sortKey] || sorters['inspectionDate-desc']);

  const groupedRows = Object.keys(stageMeta).map((stage) => {
    const rows = sortedRows.filter((row) => row.caseStage === stage);
    const withAlerts = rows.filter((row) => row.hasAlerts).length;
    const withPayments = rows.filter((row) => row.paymentRequestId).length;
    const readyRows = rows.filter((row) => !(row.readinessGaps || []).length).length;
    return { ...stageMeta[stage], rows, withAlerts, withPayments, readyRows };
  });
  const renderSignalBadges = (row) => row.signalBadges?.length ? row.signalBadges.map((badge) => `<span class="signal ${esc(badge.tone)}">${esc(badge.label)}</span>`).join(' ') : '<span class="muted">—</span>';
  const renderStatusCell = (value, tone = 'slate') => value && value !== '—' ? `<span class="signal ${esc(tone)}">${esc(value)}</span>` : '<span class="muted">—</span>';
  const inferSelectTone = (value) => {
    const raw = String(value || '').toLowerCase();
    if (!raw) return 'slate';
    if (/(done|completed|approved|ready|paid|active|ok)/.test(raw)) return 'green';
    if (/(waiting|pending|review|queued|hold)/.test(raw)) return 'amber';
    if (/(reject|blocked|failed|cancel|overdue|missing)/.test(raw)) return 'red';
    if (/(in progress|processing|ongoing|open)/.test(raw)) return 'blue';
    return 'slate';
  };
  const renderPersonCell = (primary, secondary = '', href = '') => `<div><div class="text-strong-sm">${href && primary && primary !== '—' ? `<a href="${esc(href)}" class="text-title-link">${esc(primary)}</a>` : esc(primary || '—')}</div>${secondary ? `<div class="muted text-meta-xs">${esc(secondary)}</div>` : ''}</div>`;
  const renderCompactIdentity = (value, fallbackLabel = 'Unassigned') => {
    const name = String(value || '').trim();
    if (!name) return `<div class="compact-identity"><span class="compact-avatar empty">?</span><div><div class="compact-name">${esc(fallbackLabel)}</div><div class="people-meta">No assignee yet</div></div></div>`;
    const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || '?';
    return `<div class="compact-identity"><span class="compact-avatar">${esc(initials)}</span><div><div class="compact-name">${esc(name)}</div><div class="people-meta">Custom person field</div></div></div>`;
  };
  const renderActionCell = (value) => value && value !== '—' ? `<div class="action-pill">${esc(value)}</div>` : '<span class="muted">—</span>';
  const boardTitleMeta = activeClientId ? (clientBoards.find((board) => board.key === activeClientId)?.label || 'Client board') : 'All client boards';
  const activeUser = users.find((user) => user.id === currentUserId) || null;
  const selectedBoardRow = activeSection === 'operations' ? boardRows.find((row) => row.bookingId === bookingId) || null : null;
  const focusedStage = selectedBoardRow ? stageMeta[selectedBoardRow.caseStage] : null;
  const activeBoardSummary = [
    { label: 'Live cases', value: searchableRows.length },
    { label: 'Clear to move', value: searchableRows.filter((row) => !(row.readinessGaps || []).length).length },
    { label: 'Needs eyes', value: searchableRows.filter((row) => row.hasAlerts).length },
  ];

  const currentBoardUrl = `/?section=${encodeURIComponent(activeSection)}&view=${encodeURIComponent(currentView)}&q=${encodeURIComponent(af.q || '')}&sort=${encodeURIComponent(sortKey)}&status=${encodeURIComponent(af.status || '')}&severity=${encodeURIComponent(af.severity || '')}&alertType=${encodeURIComponent(af.alertType || '')}&density=${encodeURIComponent(density)}${activeClientId ? `&clientId=${encodeURIComponent(activeClientId)}` : ''}${af.columns ? `&columns=${encodeURIComponent(af.columns)}` : ''}`;
  const userSwitcher = users.length ? `<form method="POST" action="/session/select-user" class="inline-user-switcher"><input type="hidden" name="returnTo" value="${esc(currentBoardUrl)}" /><select name="userId">${users.map((user) => `<option value="${esc(user.id)}" ${user.id === currentUserId ? 'selected' : ''}>${esc(user.fullName || user.email || user.id)} · ${esc(user.permissionRole || user.role || 'USER')}</option>`).join('')}</select><button type="submit">Switch operator</button></form><div class="muted text-meta-xs" style="margin-top:6px;">Current operator: ${esc(activeUser?.fullName || activeUser?.email || 'Default service user')}</div>` : '';
  const renderCustomBoardCell = (row, column) => {
    const effectiveKey = column.customerFieldKey || column.key;
    const value = row.customFields?.[effectiveKey];
    const optionValues = Array.isArray(column.optionsJson) ? column.optionsJson : Array.isArray(column.settingsJson?.options) ? column.settingsJson.options : [];
    const fileParts = String(value || '').split('|').map((part) => part.trim()).filter(Boolean);
    const fileLinks = fileParts.map((part) => {
      const [label, href] = part.includes(',') ? part.split(',').map((x) => x.trim()) : [part, part];
      const isLink = /^https?:\/\//i.test(href || '');
      return { label: label || href || '', href: isLink ? href : null };
    });
    const fieldInput = column.type === 'DATE'
      ? `<input name="value" type="date" value="${esc(value ? String(value).slice(0, 10) : '')}" />`
      : column.type === 'SINGLE_SELECT'
        ? `<select name="value"><option value="">Select ${esc(column.label)}</option>${optionValues.map((option) => `<option value="${esc(option)}" ${value === option ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select>`
        : column.type === 'PERSON'
          ? `<input name="value" value="${esc(value || '')}" placeholder="Name or email" />`
          : column.type === 'FILES'
            ? `<textarea name="value" placeholder="Format: label,https://file-url | label 2,https://file-url-2">${esc(value || '')}</textarea>`
            : `<input name="value" value="${esc(value || '')}" placeholder="Set ${esc(column.label)}" />`;
    const display = column.type === 'FILES'
      ? (fileLinks.length ? `<div class="file-chip-list">${fileLinks.map((file) => file.href ? `<a class="file-chip" href="${esc(file.href)}" target="_blank" rel="noreferrer">${esc(file.label)}</a>` : `<span class="file-chip">${esc(file.label)}</span>`).join('')}</div>` : '<span class="muted">No files</span>')
      : column.type === 'PERSON'
        ? renderCompactIdentity(value, 'Unassigned')
        : column.type === 'DATE'
          ? (value ? esc(formatDate(value)) : '<span class="muted">—</span>')
          : column.type === 'SINGLE_SELECT'
            ? (value ? renderStatusCell(value, inferSelectTone(value)) : '<span class="muted">—</span>')
            : (value ? esc(value) : '<span class="muted">—</span>');
    const helper = column.type === 'FILES'
      ? '<div class="field-help">Use: label,URL | label 2,URL for quick click-through attachments.</div>'
      : column.type === 'PERSON'
        ? '<div class="field-help">Use freeform assignee text for now; richer picker can come later.</div>'
        : '';
    return `<details class="custom-cell"><summary class="custom-cell-summary">${display}<span class="custom-cell-edit">Edit</span></summary><form method="POST" action="/board/custom-field/update" class="custom-cell-form"><input type="hidden" name="bookingJobId" value="${esc(row.bookingId)}" /><input type="hidden" name="columnKey" value="${esc(column.key)}" /><input type="hidden" name="returnTo" value="${esc(currentBoardUrl)}" />${fieldInput}<button type="submit">Save</button></form>${helper}</details>`;
  };

  customColumns.forEach((column) => {
    boardRows.forEach((row) => {
      const effectiveKey = column.customerFieldKey || column.key;
      if (!(effectiveKey in row.customFields)) row.customFields[effectiveKey] = null;
    });
  });

  const columnDefs = [
    { key: 'select', label: '', sticky: true, render: (row) => `<input type="checkbox" name="selected" data-actions="${esc((row.supportedActions || []).join(','))}" value="${esc(JSON.stringify({ bookingId: row.bookingId, requestId: row.paymentRequestId, alertId: row.topAlertId }))}" />` },
    { key: 'po', label: 'PO', sticky: true, render: (row) => `<div class="stack-md min-w-180 ${selectedBoardRow?.bookingId === row.bookingId ? 'focused-cell' : ''}"><div>${selectedBoardRow?.bookingId === row.bookingId ? '<div class="focused-row-kicker">Active row · side panel open</div>' : ''}<a href="${esc(row.href)}" class="text-title-link">${esc(row.poNo)}</a><div class="muted text-meta-xs">${esc(row.bookingNumber || '—')}</div></div><div class="badge-row">${selectedBoardRow?.bookingId === row.bookingId ? '<span class="focus-ring">Focused</span>' : ''}${row.paymentSummary ? `<span class="signal ${row.paymentSummary === 'PAID' ? 'green' : row.paymentSummary === 'APPROVED' ? 'blue' : 'amber'}">${esc(row.paymentSummary)}</span>` : ''}${row.readinessGaps?.length ? `<span class="signal red">${esc(row.readinessGaps.length)} gaps</span>` : `<span class="signal green">Clear to move</span>`}</div></div>` },
    { key: 'account', label: 'Account', render: (row) => `<div class="stack-md min-w-180"><div class="text-strong-sm">${esc(row.clientName || '—')}</div><div class="muted text-meta-xs">Client</div></div>` },
    { key: 'coordinator', label: 'Coordinator', render: (row) => renderInlineBoardEditor({ bookingId: row.bookingId, returnTo: currentBoardUrl, field: 'coordinatorUserId', compactAutosave: true, display: renderPersonCell(row.coordinatorName, 'Coordinator', row.coordinatorUserId ? `/?section=operations&page=users&userId=${encodeURIComponent(row.coordinatorUserId)}` : ''), input: `<select name="value"><option value="">Unassigned</option>${boardUserOptions.map((user) => `<option value="${esc(user.id)}" ${row.coordinatorUserId === user.id ? 'selected' : ''}>${esc(user.fullName || user.email || user.id)}</option>`).join('')}</select>` }) },
    { key: 'findingStatus', label: 'Inspection Status', render: (row) => renderInlineBoardEditor({ bookingId: row.bookingId, returnTo: currentBoardUrl, field: 'findingStatus', compactAutosave: true, display: renderStatusCell(row.findingStatus, row.findingStatus === 'YES' ? 'amber' : row.findingStatus === 'PENDING' ? 'blue' : 'slate'), input: `<select name="value"><option value="">Select</option><option value="NO" ${row.findingStatus === 'NO' ? 'selected' : ''}>NO</option><option value="YES" ${row.findingStatus === 'YES' ? 'selected' : ''}>YES</option><option value="PENDING" ${row.findingStatus === 'PENDING' ? 'selected' : ''}>PENDING</option></select>` }) },
    { key: 'inspectionDate', label: 'Inspection Date', render: (row) => renderInlineBoardEditor({ bookingId: row.bookingId, returnTo: currentBoardUrl, field: 'inspectionDateLast', compactAutosave: true, display: renderStatusCell(formatDate(row.inspectionDate), 'blue'), input: `<input type="date" name="value" value="${esc(row.inspectionDate ? String(row.inspectionDate).slice(0,10) : '')}" />` }) },
    { key: 'bookingNumber', label: 'Booking Number', sticky: true, render: (row) => `<div class="text-strong-sm">${esc(row.bookingNumber || '—')}</div>` },
    { key: 'mainAccount', label: 'Main Account', render: (row) => {
      const booking = bookingRows.find((item) => item.id === row.bookingId) || {};
      const currentOwner = booking.currentOwner;
      return currentOwner?.id ? renderPersonCell(currentOwner.fullName || '—', 'Current owner', `/?section=operations&page=users&userId=${encodeURIComponent(currentOwner.id)}`) : '<span class="muted">—</span>';
    } },
    { key: 'supplier', label: 'Contacts - Supplier', render: (row) => {
      const booking = bookingRows.find((item) => item.id === row.bookingId) || {};
      const partnerOptions = clientPartners.filter((item) => item.clientId === booking.client?.id && item.status !== 'INACTIVE');
      const locationOptions = clientLocations.filter((item) => item.clientId === booking.client?.id && item.status !== 'INACTIVE' && (!booking.partner?.id || !item.partnerId || item.partnerId === booking.partner.id));
      const display = renderPersonCell(row.supplierName, row.locationName && row.locationName !== '—' ? `${row.locationName}${row.locationType && row.locationType !== '—' ? ` · ${row.locationType}` : ''}` : '');
      const locationOptionData = locationOptions.map((location) => ({ id: location.id, label: location.locationName || location.id, partnerId: location.partnerId || '' }));
      return `<details class="custom-cell inline-board-editor inline-board-editor-unified" data-inline-editor><summary class="custom-cell-summary" data-inline-summary data-summary-supplier="${esc(row.supplierName || '—')}" data-summary-location="${esc(row.locationName || '—')}" data-summary-location-type="${esc(row.locationType || '')}">${display}<span class="custom-cell-edit">Edit</span></summary><div class="inline-editor-grid"><form method="POST" action="/board/inline-update" class="custom-cell-form inline-form-compact"><input type="hidden" name="bookingJobId" value="${esc(row.bookingId)}" /><input type="hidden" name="field" value="partnerId" /><input type="hidden" name="returnTo" value="${esc(currentBoardUrl)}" /><label class="field-stack inline-field-grow"><div class="label">Linked supplier</div><select name="value" data-inline-partner-select><option value="">No linked supplier</option>${partnerOptions.map((partner) => `<option value="${esc(partner.id)}" ${booking.partner?.id === partner.id ? 'selected' : ''}>${esc(partner.companyName || partner.contactPerson || partner.id)}</option>`).join('')}</select></label></form><form method="POST" action="/board/inline-update" class="custom-cell-form inline-form-compact"><input type="hidden" name="bookingJobId" value="${esc(row.bookingId)}" /><input type="hidden" name="field" value="supplierName" /><input type="hidden" name="returnTo" value="${esc(currentBoardUrl)}" /><label class="field-stack inline-field-grow"><div class="label">Text override</div><input name="value" value="${esc(booking.supplierName || '')}" placeholder="Supplier name" /></label></form><form method="POST" action="/board/inline-update" class="custom-cell-form inline-form-compact"><input type="hidden" name="bookingJobId" value="${esc(row.bookingId)}" /><input type="hidden" name="field" value="locationId" /><input type="hidden" name="returnTo" value="${esc(currentBoardUrl)}" /><label class="field-stack inline-field-grow"><div class="label">Location</div><select name="value" data-inline-location-select data-current-value="${esc(booking.location?.id || '')}" data-current-label="${esc(row.locationName || '—')}" data-location-options='${esc(JSON.stringify(locationOptionData))}'><option value="">No linked location</option>${locationOptions.map((location) => `<option value="${esc(location.id)}" ${booking.location?.id === location.id ? 'selected' : ''}>${esc(location.locationName || location.id)}</option>`).join('')}</select></label></form><div class="field-help inline-editor-help" data-inline-location-help>${locationOptions.length ? 'Location list auto-filters by linked supplier.' : 'No active location matched this client/supplier yet.'}</div></div></details>`;
    } },
    { key: 'locationAddress', label: 'Locations - Address', render: (row) => {
      const booking = bookingRows.find((item) => item.id === row.bookingId) || {};
      const label = booking.location?.address || row.locationName || '—';
      const meta = [row.locationName, row.locationType].filter(Boolean).join(' · ');
      return `<div class="stack-md min-w-180"><div class="text-strong-sm">${esc(label)}</div><div class="muted text-meta-xs">${esc(meta || 'Location')}</div></div>`;
    } },
    { key: 'country', label: 'Country', render: (row) => renderInlineBoardEditor({ bookingId: row.bookingId, returnTo: currentBoardUrl, field: 'country', compactAutosave: true, display: renderStatusCell(row.country, 'slate'), input: `<input name="value" value="${esc(row.country || '')}" placeholder="Country" />` }) },
    { key: 'city', label: 'City', render: (row) => renderInlineBoardEditor({ bookingId: row.bookingId, returnTo: currentBoardUrl, field: 'city', compactAutosave: true, display: esc(row.city || '—'), input: `<input name="value" value="${esc(row.city || '')}" placeholder="City" />` }) },
    { key: 'shipmentType', label: 'Shipment Type', render: (row) => renderStatusCell(row.shipmentType, 'blue') },
    { key: 'inspector', label: 'Assigned Inspectors', render: (row) => renderInlineBoardEditor({ bookingId: row.bookingId, returnTo: currentBoardUrl, field: 'leadInspectorId', compactAutosave: true, display: renderPersonCell(row.inspectorName, 'Inspector', row.leadInspectorId ? `/inspectors/${encodeURIComponent(row.leadInspectorId)}` : ''), input: `<select name="value"><option value="">Unassigned</option>${boardInspectorOptions.map((inspector) => `<option value="${esc(inspector.id)}" ${row.leadInspectorId === inspector.id ? 'selected' : ''}>${esc(inspector.fullName || inspector.id)}</option>`).join('')}</select>` }) },
    { key: 'bookingDate', label: 'Booking Date', render: (row) => esc(formatDate(row.bookingDate)) },
    { key: 'etdAt', label: 'ETD', render: (row) => esc(formatDate(row.etdAt)) },
    { key: 'checkIn', label: 'Last Check-In', render: (row) => esc(formatDateTime(row.lastCheckIn)) },
    { key: 'reportPic', label: 'Report PIC', render: (row) => {
      const booking = bookingRows.find((item) => item.id === row.bookingId) || {};
      const currentOwner = booking.currentOwner;
      return currentOwner?.id ? renderPersonCell(currentOwner.fullName || '—', 'Report PIC', `/?section=operations&page=users&userId=${encodeURIComponent(currentOwner.id)}`) : '<span class="muted">—</span>';
    } },
    { key: 'report', label: 'Report', hiddenByDefault: true, render: (row) => {
      const booking = bookingRows.find((item) => item.id === row.bookingId);
      const assets = booking?.reportAssets || [];
      if (assets.length) {
        const refs = assets.map((asset) => asset.lotRef || asset.containerRef).filter(Boolean).slice(0, 2).join(' · ');
        return `<div class="board-summary-cell board-summary-report"><div class="board-summary-top"><span class="summary-pill summary-pill-green">${esc(String(assets.length))} asset(s)</span></div><div class="board-summary-sub">${esc(refs || 'Report linked')}</div></div>`;
      }
      return renderStatusCell(row.reportCaptured ? 'Done' : 'Pending', row.reportCaptured ? 'green' : 'amber');
    } },
    { key: 'reportStatus', label: 'Report Status', render: (row) => renderStatusCell(row.reportStatus, row.reportStatus === 'Done' ? 'green' : 'amber') },
    { key: 'containerNumber', label: 'Container Number', render: (row) => row.containerNumber && row.containerNumber !== '—' ? esc(row.containerNumber) : '<span class="muted">—</span>' },
    { key: 'reference', label: 'Reference', render: (row) => esc(bookingRows.find((booking) => booking.id === row.bookingId)?.referenceNo || '—') },
    { key: 'invoice', label: 'Invoice', render: (row) => row.invoiceNumber && row.invoiceNumber !== '—' ? esc(row.invoiceNumber) : '<span class="muted">—</span>' },
    { key: 'sealNumber', label: 'Seal Number', render: (row) => row.sealNumber && row.sealNumber !== '—' ? esc(row.sealNumber) : '<span class="muted">—</span>' },
    { key: 'factoryName', label: 'Factory Name', hiddenByDefault: true, render: (row) => {
      const booking = bookingRows.find((item) => item.id === row.bookingId) || {};
      const locationOptions = clientLocations.filter((item) => item.clientId === booking.client?.id && item.status !== 'INACTIVE' && (!booking.partner?.id || !item.partnerId || item.partnerId === booking.partner.id));
      const display = row.locationName && row.locationName !== '—' ? esc(row.locationName) : '<span class="muted">—</span>';
      return renderInlineBoardEditor({
        bookingId: row.bookingId,
        returnTo: currentBoardUrl,
        field: 'locationId',
        compactAutosave: true,
        display,
        input: `<select name="value"><option value="">No linked location</option>${locationOptions.map((location) => `<option value="${esc(location.id)}" ${booking.location?.id === location.id ? 'selected' : ''}>${esc(location.locationName || location.id)}</option>`).join('')}</select>`,
        helper: `<div class="field-help">Only shows active locations for this client${booking.partner?.id ? ' and matching supplier' : ''}.</div>`,
      });
    } },
    { key: 'crd', label: 'Cargo Ready Date', hiddenByDefault: true, render: (row) => esc(formatDate(row.cargoReadyDate)) },
    { key: 'canInspectWithoutLots', label: 'Inspect Without Lot Details', hiddenByDefault: true, render: (row) => renderStatusCell(row.canInspectWithoutLots ? 'YES' : 'NO', row.canInspectWithoutLots ? 'green' : 'slate') },
    { key: 'requestCertificates', label: 'Certificates Required', hiddenByDefault: true, render: (row) => renderStatusCell(row.requestCertificates ? 'YES' : 'NO', row.requestCertificates ? 'green' : 'slate') },
    { key: 'documentCategory', label: 'Document Category', hiddenByDefault: true, render: (row) => row.documentCategory && row.documentCategory !== '—' ? esc(row.documentCategory) : '<span class="muted">—</span>' },
    { key: 'lots', label: 'LOTS', hiddenByDefault: true, render: (row) => summarizeText(row.lotsText, 24) },
    { key: 'certificateWorkflow', label: 'Certificates', hiddenByDefault: true, render: (row) => {
      const chips = [];
      if (row.certificateRequested) chips.push('<span class="summary-pill summary-pill-gold">Requested</span>');
      if (row.certificateReceived) chips.push('<span class="summary-pill summary-pill-blue">Received</span>');
      if (row.certificateVerified) chips.push('<span class="summary-pill summary-pill-green">Verified</span>');
      return chips.length ? `<div class="board-summary-cell"><div class="board-summary-top">${chips.join('')}</div></div>` : '<span class="muted">—</span>';
    } },
    { key: 'documents', label: 'Documents', hiddenByDefault: true, render: (row) => {
      const booking = bookingRows.find((item) => item.id === row.bookingId);
      const docs = booking?.documents || [];
      if (docs.length) {
        const certCount = docs.filter((doc) => doc.isCertificate).length;
        const categories = Array.from(new Set(docs.map((doc) => doc.category).filter(Boolean))).slice(0, 2).join(' · ');
        return `<div class="board-summary-cell board-summary-docs"><div class="board-summary-top"><span class="summary-pill summary-pill-blue">${esc(String(docs.length))} doc(s)</span>${certCount ? `<span class="summary-pill summary-pill-gold">${esc(String(certCount))} cert</span>` : ''}</div><div class="board-summary-sub">${esc(categories || docs.map((doc) => doc.label).slice(0, 2).join(' · ') || 'Linked docs')}</div></div>`;
      }
      return summarizeText(row.documentsText, 24);
    } },
    { key: 'tlc', label: 'TLC', hiddenByDefault: true, render: (row) => summarizeText(row.tlcText, 18) },
    { key: 'pspi', label: 'PSPI', hiddenByDefault: true, render: (row) => summarizeText(row.pspiText, 18) },
    { key: 'formattedData', label: 'Formatted Data', hiddenByDefault: true, render: (row) => summarizeText(row.formattedDataText, 22) },
    { key: 'ot', label: 'OT', hiddenByDefault: true, render: (row) => summarizeText(row.otDuration, 18) },
    { key: 'notes', label: 'Notes', hiddenByDefault: true, render: (row) => renderInlineBoardEditor({ bookingId: row.bookingId, returnTo: currentBoardUrl, field: 'remarks', compactAutosave: true, display: summarizeText(bookingRows.find((booking) => booking.id === row.bookingId)?.remarks, 28), input: `<textarea name="value" placeholder="Notes">${esc(bookingRows.find((booking) => booking.id === row.bookingId)?.remarks || '')}</textarea>` }) },
    { key: 'nextAction', label: 'Assignment', hiddenByDefault: true, render: (row) => {
      const booking = bookingRows.find((item) => item.id === row.bookingId) || {};
      const currentOwner = booking.currentOwner;
      const display = currentOwner?.id
        ? `<div class="stack-md min-w-180">${renderPersonCell(currentOwner.fullName || row.nextAction, 'Current owner', `/?section=operations&page=users&userId=${encodeURIComponent(currentOwner.id)}`)}</div><div class="muted text-meta-xs">${esc(booking.nextAction || '—')}</div>`
        : `<div class="stack-md min-w-180">${renderActionCell(booking.nextAction || row.coordinatorName || row.nextAction)}</div>`;
      return `<details class="custom-cell inline-board-editor inline-board-editor-unified" data-inline-editor><summary class="custom-cell-summary" data-inline-summary data-summary-owner="${esc(currentOwner?.fullName || '')}" data-summary-owner-url="${esc(currentOwner?.id ? `/?section=operations&page=users&userId=${encodeURIComponent(currentOwner.id)}` : '')}" data-summary-next-action="${esc(booking.nextAction || row.coordinatorName || row.nextAction || '—')}">${display}<span class="custom-cell-edit">Edit</span></summary><div class="inline-editor-grid"><form method="POST" action="/board/inline-update" class="custom-cell-form inline-form-compact"><input type="hidden" name="bookingJobId" value="${esc(row.bookingId)}" /><input type="hidden" name="field" value="currentOwnerUserId" /><input type="hidden" name="returnTo" value="${esc(currentBoardUrl)}" /><label class="field-stack inline-field-grow"><div class="label">Current owner</div><select name="value" data-inline-owner-select><option value="">Unassigned</option>${boardUserOptions.map((user) => `<option value="${esc(user.id)}" ${currentOwner?.id === user.id ? 'selected' : ''}>${esc(user.fullName || user.email || user.id)}</option>`).join('')}</select></label></form><form method="POST" action="/board/inline-update" class="custom-cell-form inline-form-compact"><input type="hidden" name="bookingJobId" value="${esc(row.bookingId)}" /><input type="hidden" name="field" value="nextAction" /><input type="hidden" name="returnTo" value="${esc(currentBoardUrl)}" /><label class="field-stack inline-field-grow"><div class="label">Next action</div><input name="value" value="${esc(booking.nextAction || '')}" placeholder="What should happen next" data-inline-next-action-input /></label></form></div></details>`;
    } },
    { key: 'check', label: 'Check', render: (row) => renderSignalBadges(row) },
  ];

  const boardUserOptions = Array.isArray(users?.data) ? users.data : Array.isArray(users) ? users : [];
  const boardInspectorOptions = Array.isArray(inspectors?.data) ? inspectors.data : Array.isArray(inspectors) ? inspectors : [];

  const customColumnDefs = customColumns.map((column) => ({
    key: column.key,
    label: activeClientId === 'e4cd179e-0f07-4b78-a8f1-082a80e11a94' && column.customerFieldKey === 'ain' ? 'Asin' : column.label,
    render: (row) => renderCustomBoardCell(row, column),
    hiddenByDefault: column.hiddenByDefault || column.defaultVisibility === false,
  }));
  const prioritizedColumnDefs = [];
  const consumedCustomKeys = new Set();
  const pushCore = (key) => {
    const found = columnDefs.find((col) => col.key === key);
    if (found && !prioritizedColumnDefs.some((col) => col.key === found.key)) prioritizedColumnDefs.push(found);
  };
  const pushCustomByFieldKey = (fieldKey) => {
    const found = customColumns.find((col) => col.customerFieldKey === fieldKey);
    if (!found) return;
    const def = customColumnDefs.find((col) => col.key === found.key);
    if (def && !prioritizedColumnDefs.some((col) => col.key === def.key)) {
      prioritizedColumnDefs.push(def);
      consumedCustomKeys.add(def.key);
    }
  };

  pushCore('select');
  pushCustomByFieldKey('ain');
  pushCore('po');
  pushCustomByFieldKey('node_location');
  pushCustomByFieldKey('warehouse_code');
  pushCore('coordinator');
  pushCore('findingStatus');
  pushCore('inspectionDate');
  pushCore('containerLoadingDate');
  pushCore('bookingNumber');

  const mergedColumnDefs = [
    ...prioritizedColumnDefs,
    ...columnDefs.filter((col) => !prioritizedColumnDefs.some((picked) => picked.key === col.key)),
    ...customColumnDefs.filter((col) => !consumedCustomKeys.has(col.key)),
  ];
  const visibleOrder = new URLSearchParams(currentBoardUrl.split('?')[1] || '').getAll('visibleKeys');
  const visibleColumnsBase = mergedColumnDefs.filter((col) => !hiddenColumns.has(col.key) && !col.hiddenByDefault);
  const visibleColumns = visibleOrder.length
    ? visibleOrder.map((key) => visibleColumnsBase.find((col) => col.key === key)).filter(Boolean)
    : visibleColumnsBase;
  const totalSelectable = groupedRows.reduce((sum, group) => sum + group.rows.length, 0);
  const renderBoardRow = (row) => `<tr data-href="${esc(row.href)}" class="board-row ${selectedBoardRow?.bookingId === row.bookingId ? 'active' : ''}">${visibleColumns.map((col, index) => `<td class="${col.sticky ? `sticky-col sticky-${index + 1}` : ''} ${selectedBoardRow?.bookingId === row.bookingId ? 'focused-td' : ''}">${col.render(row)}</td>`).join('')}</tr>`;

  const filteredPaymentRows = activeClientId
    ? (paymentRequests?.data || []).filter((row) => (row.bookingJob?.client?.id || 'unassigned') === activeClientId)
    : (paymentRequests?.data || []);
  const filteredAlertRows = activeClientId
    ? (alerts?.data || []).filter((row) => {
        const paymentClientId = row.paymentRequest?.bookingJob?.client?.id;
        const bookingClientId = row.bookingJob?.client?.id;
        return (paymentClientId || bookingClientId || 'unassigned') === activeClientId;
      })
    : (alerts?.data || []);
  const selectedPayment = filteredPaymentRows.find((row) => row.id === paymentRequestId) || null;
  const selectedAlert = filteredAlertRows.find((row) => row.id === alertId) || null;
  const selectedContactId = embeddedManagement?.kind === 'contacts' ? (new URLSearchParams((embeddedManagement.returnTo || '').split('?')[1] || '').get('id') || '') : '';
  const selectedLocationId = embeddedManagement?.kind === 'locations' ? (new URLSearchParams((embeddedManagement.returnTo || '').split('?')[1] || '').get('id') || '') : '';
  const selectedContact = embeddedManagement?.kind === 'contacts' ? (embeddedManagement.items || []).find((row) => row.id === selectedContactId) || null : null;
  const selectedLocation = embeddedManagement?.kind === 'locations' ? (embeddedManagement.items || []).find((row) => row.id === selectedLocationId) || null : null;
  const panelBaseHref = `/?section=${encodeURIComponent(activeSection)}${activeClientId ? `&clientId=${encodeURIComponent(activeClientId)}` : ''}`;
  const bookingPanelBody = buildBookingPanelBody({ selectedBoardRow, activeClientId, renderSignalBadges, inspectors, users, clientPartners, clientLocations });
  const paymentPanelBody = buildPaymentPanelBody({ selectedPayment, activeClientId });
  const alertPanelBody = buildAlertPanelBody({ selectedAlert, activeClientId });
  const workspaceMenuConfig = workspaceMenu?.data || workspaceMenu || { groups: [] };
  const workspaceFavoritePins = (workspaceFavorites?.data?.pins || workspaceFavorites?.pins || []).filter(Boolean);
  const boardByKey = new Map(clientBoards.map((board) => [board.key, board]));
  const boardCountByKey = new Map(clientBoards.map((board) => [board.key, board.count || 0]));
  const configuredGroups = (workspaceMenuConfig.groups || []).map((group) => ({
    ...group,
    boards: (group.clients || []).map((client) => boardByKey.get(client.id) || {
      key: client.id,
      label: client.name,
      count: boardCountByKey.get(client.id) || 0,
      href: buildBoardHref('operations', client.id),
    }),
  })).filter((group) => group.boards.length);
  const workspaceGroups = (configuredGroups.length
    ? configuredGroups
    : [{ id: 'fallback-asia', label: 'Asia', color: '#60a5fa', boards: clientBoards }]).filter((group) => (group.boards || []).length);
  const activeWorkspaceLabel = activeClientId
    ? (workspaceGroups.find((group) => group.boards.some((board) => board.key === activeClientId))?.label || 'Workspace')
    : (workspaceGroups[0]?.label || 'Workspace');
  const embeddedManagementBody = embeddedManagement?.kind === 'new-case'
    ? embeddedManagement.body || ''
    : embeddedManagement?.kind === 'clients'
      ? buildClientsManagementBody({ items: embeddedManagement.items || [], drawer: embeddedManagement.drawer || null, returnTo: embeddedManagement.returnTo || '/?section=operations&page=clients' })
      : embeddedManagement?.kind === 'contacts'
        ? buildContactsManagementBody({ items: embeddedManagement.items || [], q: embeddedManagement.q || '', sort: embeddedManagement.sort || '', returnTo: embeddedManagement.returnTo || '/?section=operations&page=contacts' })
        : embeddedManagement?.kind === 'locations'
          ? buildLocationsManagementBody({ items: embeddedManagement.items || [], q: embeddedManagement.q || '', sort: embeddedManagement.sort || '', returnTo: embeddedManagement.returnTo || '/?section=operations&page=locations' })
          : embeddedManagement?.kind === 'inspectors'
        ? buildInspectorsManagementBody({ items: embeddedManagement.items || [], drawer: embeddedManagement.drawer || null, returnTo: embeddedManagement.returnTo || '/?section=operations&page=inspectors' })
        : embeddedManagement?.kind === 'users'
          ? (embeddedManagement.selectedUser
              ? (embeddedManagement.selectedUserMode === 'edit'
                  ? buildUserEditBody({ ...embeddedManagement.selectedUser, fieldErrors: embeddedManagement.selectedUser.fieldErrors || {} }, flash)
                  : buildUserDetailBody(embeddedManagement.selectedUser, { bookings: embeddedManagement.selectedUserBookings || [], activity: embeddedManagement.selectedUserActivity || [] }, flash))
              : buildUsersManagementBody({ items: embeddedManagement.items || [], filters: embeddedManagement.filters || {}, returnTo: embeddedManagement.returnTo || '/?section=operations&page=users' }))
          : embeddedManagement?.kind === 'imports'
            ? buildImportsManagementBody({ items: embeddedManagement.items || [], selectedBatch: embeddedManagement.selectedBatch || null, selectedRows: embeddedManagement.selectedRows || [], selectedTemplateKey: embeddedManagement.selectedTemplateKey || 'BOARD_CASES_V1', returnTo: embeddedManagement.returnTo || '/?section=operations&page=imports' })
            : '';

  const newCaseOverlay = embeddedManagement?.kind === 'new-case' ? '' : renderNewCaseDrawer(newCase || {});

  const customerFieldsCta = activeClientId ? `<a class="view-chip" href="/clients/${encodeURIComponent(activeClientId)}">Customer fields</a>` : '';
  return `<!doctype html><html><head><meta charset="utf-8" /><title>Cargo Ops Board</title><style>${renderAppStyles()}</style><script src="/assets/vendor/xlsx.full.min.js"></script></head><body>${newCaseOverlay}${renderAddColumnDrawer(columnBuilder || {})}${renderManageColumnsDrawer(manageColumns || {})}${renderWorkspaceAdminDrawer(workspaceAdmin || {})}${renderMasterDataAdminDrawer(masterDataAdmin || {})}${selectedBoardRow && activeSection === 'operations' ? renderSidePanel({ title: selectedBoardRow.poNo || 'Booking preview', subtitle: activeClientId ? `Secondary layer · ${boardTitleMeta}` : 'Secondary layer · board preview', body: bookingPanelBody, closeHref: panelBaseHref }) : ''}${selectedPayment && activeSection === 'payments' ? renderSidePanel({ title: selectedPayment.requestNo || 'Payment detail', subtitle: activeClientId ? `Secondary layer · ${boardTitleMeta}` : 'Secondary layer · payment detail', body: paymentPanelBody, closeHref: panelBaseHref }) : ''}${selectedAlert && activeSection === 'alerts' ? renderSidePanel({ title: selectedAlert.title || 'Issue detail', subtitle: activeClientId ? `Secondary layer · ${boardTitleMeta}` : 'Secondary layer · issue detail', body: alertPanelBody, closeHref: panelBaseHref }) : ''}${selectedContact && embeddedManagement?.kind === 'contacts' ? renderSidePanel({ title: selectedContact.companyName || 'Contact detail', subtitle: 'Contacts board · edit panel', body: buildContactDetailPanelBody(selectedContact), closeHref: '/?section=operations&page=contacts' }) : ''}${selectedLocation && embeddedManagement?.kind === 'locations' ? renderSidePanel({ title: selectedLocation.locationName || 'Location detail', subtitle: 'Locations board · edit panel', body: buildLocationDetailPanelBody(selectedLocation), closeHref: '/?section=operations&page=locations' }) : ''}<div class="app"><aside class="sidebar"><div class="sidebar-shell sidebar-shell-minimal"><div class="sidebar-hero sidebar-hero-compact sidebar-hero-minimal"><div class="brand">Cargo Operations</div><div class="muted">Điều hướng nhanh, gọn, ít nhiễu.</div></div><div class="workspace-menu-card" id="workspace-menu-card" data-active-client-id="${esc(activeClientId)}"><div class="workspace-menu-top"><div><div class="label">Boards</div><div class="workspace-menu-title" id="workspace-menu-title">${esc(activeWorkspaceLabel)}</div></div><a href="/?section=operations&panel=workspace-admin" class="workspace-menu-plus" aria-label="Open workspace admin">⚙</a></div><label class="workspace-search"><span class="workspace-search-icon">⌕</span><input id="workspace-search-input" type="text" placeholder="Search clients" autocomplete="off" /></label><div id="workspace-menu-groups"><div class="workspace-group"><div class="workspace-group-list workspace-group-list-flat">${([{ key: '', label: 'All boards', count: boardRows.length }, ...clientBoards.map((board) => ({ key: board.key, label: board.label, count: board.count || 0 }))]).map((board) => `<a class="workspace-item workspace-item-flat ${activeClientId === board.key ? 'active' : (!board.key && !activeClientId ? 'active' : '')}" data-workspace-item data-workspace-key="${esc(board.key)}" data-workspace-name="${esc((board.label || '').toLowerCase())}" data-workspace-label="${esc(board.label || '')}" href="${esc(buildBoardHref('operations', board.key))}"><span class="workspace-item-dot"></span><span class="workspace-item-label">${esc(board.label)}</span><span class="workspace-item-meta">${esc(board.count || 0)}</span></a>`).join('') || '<div class="workspace-empty">No client boards yet</div>'}</div></div></div><div id="workspace-search-empty" class="workspace-empty" style="display:none;">No clients match search</div></div><div class="nav-group nav-group-primary nav-group-minimal"><div class="label">Navigate</div><a class="nav-item nav-item-hero ${activeSection === 'operations' ? 'active' : ''}" href="${buildBoardHref('operations', activeClientId)}"><div class="nav-item-main"><span class="nav-item-title">Inspection Cases</span><span class="nav-item-sub">Main queue</span></div><span class="nav-item-count">${esc(searchableRows.length)}</span></a><a class="nav-item nav-item-hero ${(newCase?.open || embeddedManagement?.kind === 'new-case') ? 'active' : ''}" href="/?section=operations&panel=new-case${activeClientId ? `&clientId=${encodeURIComponent(activeClientId)}` : ''}"><div class="nav-item-main"><span class="nav-item-title">Create New Case</span><span class="nav-item-sub">Fast intake · most important flow</span></div><span class="nav-item-count">＋</span></a>${[['payments','Payments', inboxRows.length],['alerts','Issues', alertSummary.data.totals.open]].map(([key,label,count]) => `<a class="nav-item nav-item-secondary ${(key === 'payments' && activeSection === 'payments') || (key === 'alerts' && activeSection === 'alerts') ? 'active' : ''}" href="${buildBoardHref(key, activeClientId)}"><div class="nav-item-main"><span class="nav-item-title">${esc(label)}</span></div><span class="nav-item-count">${esc(count)}</span></a>`).join('')}</div><div class="nav-group nav-group-minimal"><div class="label">Manage</div><a class="nav-item nav-item-secondary ${embeddedManagement?.kind === 'users' ? 'active' : ''}" href="/?section=operations&page=users"><div class="nav-item-main"><span class="nav-item-title">Users</span><span class="nav-item-sub">Management + ownership</span></div></a><a class="nav-item nav-item-secondary ${(masterDataAdmin?.open && masterDataAdmin?.kind === 'clients') || embeddedManagement?.kind === 'clients' ? 'active' : ''}" href="/?section=operations&page=clients"><div class="nav-item-main"><span class="nav-item-title">Clients</span><span class="nav-item-sub">Management + CRM</span></div></a><a class="nav-item nav-item-secondary ${embeddedManagement?.kind === 'contacts' ? 'active' : ''}" href="/?section=operations&page=contacts"><div class="nav-item-main"><span class="nav-item-title">Contacts</span><span class="nav-item-sub">Excel-style supplier / FF list</span></div></a><a class="nav-item nav-item-secondary ${embeddedManagement?.kind === 'locations' ? 'active' : ''}" href="/?section=operations&page=locations"><div class="nav-item-main"><span class="nav-item-title">Locations</span><span class="nav-item-sub">Excel-style factory / CFS list</span></div></a><a class="nav-item nav-item-secondary ${(masterDataAdmin?.open && masterDataAdmin?.kind === 'inspectors') || embeddedManagement?.kind === 'inspectors' ? 'active' : ''}" href="/?section=operations&page=inspectors"><div class="nav-item-main"><span class="nav-item-title">Inspectors</span><span class="nav-item-sub">Management + profile</span></div></a><a class="nav-item nav-item-secondary ${embeddedManagement?.kind === 'imports' ? 'active' : ''}" href="/?section=operations&page=imports"><div class="nav-item-main"><span class="nav-item-title">Data Imports</span><span class="nav-item-sub">Template preview + commit</span></div></a><a class="nav-item nav-item-secondary ${(columnBuilder?.open || manageColumns?.open) ? 'active' : ''}" href="${buildBoardHref('operations', activeClientId, { panel: 'manage-columns' })}"><div class="nav-item-main"><span class="nav-item-title">Board Setup</span></div><span class="nav-item-count">${esc(customColumns.length)}</span></a><a class="nav-item nav-item-secondary ${workspaceAdmin?.open ? 'active' : ''}" href="${buildBoardHref('operations', activeClientId, { panel: 'workspace-admin' })}"><div class="nav-item-main"><span class="nav-item-title">Workspace</span></div></a></div></div></aside><main class="main">${embeddedManagementBody || `${flash ? `<div class="flash ${esc(flash.type || 'success')}">${esc(flash.message || '')}</div>` : ''}${renderOperationsBoardShell({ boardTitleMeta, groupedRows, searchableRows, selectedBoardRow, activeSection, activeClientId, totalSelectable, density, visibleColumns, renderBoardRow, renderSignalBadges, af, currentView, sortKey })}<div class="card compact rounded-xl board-controls-card board-controls-card-inline"><div class="board-controls-inline-top"><div class="board-controls-inline-copy"><div class="label">${esc(activeClientId ? 'Client case board' : activeSection === 'payments' ? 'Secondary surface · Payments' : activeSection === 'alerts' ? 'Secondary surface · Alerts' : 'Case boards')}</div><div class="board-controls-inline-title">${esc(activeClientId ? `${(clientBoards.find((board) => board.key === activeClientId)?.label) || 'Client'} board` : activeSection === 'payments' ? 'Payments' : activeSection === 'alerts' ? 'Alerts' : 'Cargo operations board')}</div><div class="board-controls-inline-sub">${esc(activeSection === 'operations' ? 'Danh sách case được đẩy lên trước; bộ lọc và điều hướng gói gọn ngay bên dưới.' : activeSection === 'payments' ? 'Payment queue vẫn theo scope của board hiện tại.' : 'Alert queue bám theo board hiện tại để xử lý nhanh.')}</div></div><div class="board-controls-inline-meta">${activeSection === 'operations' ? `<div class="board-hero-stat emphasis"><span>Board scope</span><strong>${esc(boardTitleMeta)}</strong></div><div class="board-hero-stat"><span>Focused row</span><strong>${esc(selectedBoardRow?.poNo || 'None')}</strong></div><div class="board-hero-stat ${focusedStage ? 'tone' : ''}"><span>Current lane</span><strong>${esc(focusedStage?.title || 'All buckets')}</strong></div>` : `<div class="board-hero-stat emphasis"><span>Board scope</span><strong>${esc(boardTitleMeta)}</strong></div><div class="board-hero-stat"><span>Live cases</span><strong>${esc(searchableRows.length)}</strong></div><div class="board-hero-stat"><span>${esc(activeSection === 'payments' ? 'Requests' : 'Needs eyes')}</span><strong>${esc(activeSection === 'payments' ? filteredPaymentRows.length : filteredAlertRows.length)}</strong></div>`}</div></div><div class="board-controls-inline-actions">${userSwitcher}<div class="board-primary-actions ${activeSection === 'operations' ? '' : 'is-hidden'}"><a class="view-chip active" href="/?section=operations&panel=new-case${activeClientId ? `&clientId=${encodeURIComponent(activeClientId)}` : ''}">Create New Case</a></div><div class="view-chip-row tight"><a class="view-chip ${activeSection === 'operations' ? 'active' : ''}" href="/?section=operations${activeClientId ? `&clientId=${encodeURIComponent(activeClientId)}` : ''}">Board</a><a class="view-chip secondary-chip ${activeSection === 'payments' ? 'active' : ''}" href="/?section=payments${activeClientId ? `&clientId=${encodeURIComponent(activeClientId)}` : ''}">Payments</a><a class="view-chip secondary-chip ${activeSection === 'alerts' ? 'active' : ''}" href="/?section=alerts${activeClientId ? `&clientId=${encodeURIComponent(activeClientId)}` : ''}">Issues</a><a class="view-chip secondary-chip ${(columnBuilder?.open || manageColumns?.open || workspaceAdmin?.open) ? 'active' : ''}" href="/?section=operations&panel=manage-columns${activeClientId ? `&clientId=${encodeURIComponent(activeClientId)}` : ''}">Board Setup</a>${customerFieldsCta}<a class="view-chip ${embeddedManagement?.kind === 'users' ? 'active' : ''}" href="/?section=operations&page=users">Users</a><a class="view-chip ${embeddedManagement?.kind === 'clients' ? 'active' : ''}" href="/?section=operations&page=clients${activeClientId ? `&clientId=${encodeURIComponent(activeClientId)}` : ''}">Clients</a><a class="view-chip" href="/?section=operations&page=imports">Data Imports</a><a class="view-chip" href="/internal/security-report">Security</a><a class="view-chip" href="/internal/permissions">Access Roles</a></div><input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-board-import-input hidden /><div class="sub board-import-helper" data-board-import-status ${activeSection === 'operations' ? '' : 'hidden'}>📥 BOARD_CASES_V1 · bấm Import ở lane nào thì preview batch sẽ khóa target stage theo lane đó.</div><form method="GET" action="/" class="toolbar toolbar-shell toolbar-shell-inline ${activeSection === 'operations' || activeSection === 'payments' || activeSection === 'alerts' ? '' : 'is-hidden'}"><input type="hidden" name="section" value="${esc(activeSection)}" /><input type="hidden" name="view" value="${esc(currentView)}" /><input type="hidden" name="clientId" value="${esc(activeClientId)}" /><input type="hidden" name="paymentStatus" value="${esc(af.paymentStatus || '')}" />${activeSection === 'operations' ? `<input name="q" placeholder="Search booking / client / supplier / next action" value="${esc(af.q || '')}" /><select name="sort"><option value="inspectionDate-desc" ${sortKey === 'inspectionDate-desc' ? 'selected' : ''}>Inspection date ↓</option><option value="inspectionDate-asc" ${sortKey === 'inspectionDate-asc' ? 'selected' : ''}>Inspection date ↑</option><option value="lastCheckIn-desc" ${sortKey === 'lastCheckIn-desc' ? 'selected' : ''}>Last check-in ↓</option><option value="client-asc" ${sortKey === 'client-asc' ? 'selected' : ''}>Client A→Z</option><option value="status-asc" ${sortKey === 'status-asc' ? 'selected' : ''}>Substatus A→Z</option></select><select name="density"><option value="compact" ${density === 'compact' ? 'selected' : ''}>Compact</option><option value="comfortable" ${density === 'comfortable' ? 'selected' : ''}>Comfortable</option></select><button type="submit">Apply</button>` : activeSection === 'payments' ? `<input name="q" placeholder="Search payment request / booking / inspector" value="${esc(af.q || '')}" /><select name="paymentStatus"><option value="">All payment status</option>${['DRAFT','PENDING_COORDINATOR_REVIEW','PENDING_FINANCE_REVIEW','APPROVED','REJECTED','PAID'].map((value) => `<option value="${value}" ${af.paymentStatus === value ? 'selected' : ''}>${value}</option>`).join('')}</select><button type="submit">Apply</button>` : `<select name="status"><option value="">All alert status</option>${['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'DISMISSED'].map((value) => `<option value="${value}" ${af.status === value ? 'selected' : ''}>${value}</option>`).join('')}</select><select name="severity"><option value="">Severity</option>${['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((value) => `<option value="${value}" ${af.severity === value ? 'selected' : ''}>${value}</option>`).join('')}</select><select name="alertType"><option value="">Issue type</option>${['MISSING_SUPPLIER_INFO', 'INSPECTOR_NOT_ASSIGNED', 'NO_PHOTOS_RECEIVED', 'VERIFYCARGO_PENDING', 'CASE_OVERDUE', 'HIGH_FEE'].map((value) => `<option value="${value}" ${af.alertType === value ? 'selected' : ''}>${value}</option>`).join('')}</select><button type="submit">Apply</button>`}</form></div></div>` }<script>
(function(){
  const BOARD_IMPORT_TEMPLATE_KEY = 'BOARD_CASES_V1';
  const BOARD_IMPORT_HEADERS = ['client_name', 'booking_number', 'reference_no', 'po_number', 'supplier_name', 'country', 'city', 'inspection_date', 'shipment_type', 'coordinator_email', 'pt_owner_email', 'current_owner_email', 'lead_inspector_email', 'remarks'];
  const boxes = Array.from(document.querySelectorAll('input[name="selected"]'));
  const countEl = document.getElementById('selection-count');
  const previewEl = document.getElementById('selection-preview');
  const actionEl = document.getElementById('selection-action');
  const submitEl = document.getElementById('selection-submit');
  const panelEl = document.getElementById('selection-panel');
  const boardImportTriggers = Array.from(document.querySelectorAll('[data-board-import-trigger]'));
  const boardImportInput = document.querySelector('[data-board-import-input]');
  const boardImportStatus = document.querySelector('[data-board-import-status]');
  let activeBoardImportTarget = { stage: 'INTAKE', label: 'New Requests' };
  const workspaceSearchInput = document.getElementById('workspace-search-input');
  let workspaceItems = Array.from(document.querySelectorAll('[data-workspace-item]'));
  let workspaceGroupEls = Array.from(document.querySelectorAll('[data-workspace-group]'));
  const workspaceMenuCard = document.getElementById('workspace-menu-card');
  const sidebarEl = document.querySelector('.sidebar');
  const workspaceEmpty = document.getElementById('workspace-search-empty');
  let workspaceToggles = Array.from(document.querySelectorAll('[data-workspace-toggle]'));
  let workspacePins = Array.from(document.querySelectorAll('[data-workspace-pin]'));
  const STORAGE_GROUPS = 'cargo.workspace.groups.v1';
  const STORAGE_PINS = 'cargo.workspace.pins.v1';
  const STORAGE_MENU_SCROLL = 'cargo.workspace.menu.scroll.v1';
  const SERVER_PINS = ${JSON.stringify(workspaceFavoritePins)};
  const labels = {
    'ack-selected-alerts': 'ack alerts',
    'resolve-selected-alerts': 'resolve alerts',
    'dismiss-selected-alerts': 'dismiss alerts',
    'coordinator-approve-selected': 'coordinator approve',
    'coordinator-reject-selected': 'coordinator reject',
    'finance-approve-selected': 'finance approve',
    'finance-reject-selected': 'finance reject',
    'mark-paid-selected': 'mark paid'
  };
  const getSelected = () => boxes.filter((b)=>b.checked);
  const updatePreview = () => {
    const selected = getSelected();
    if (countEl) countEl.textContent = String(selected.length);
    if (panelEl) panelEl.style.display = selected.length ? 'block' : 'none';
    const actionCounts = new Map();
    selected.forEach((box)=>{
      const raw = box.getAttribute('data-actions') || '';
      raw.split(',').filter(Boolean).forEach((action)=> actionCounts.set(action, (actionCounts.get(action) || 0) + 1));
    });
    const parts = Array.from(actionCounts.entries()).map(([action, count]) => (labels[action] || action) + ': ' + count);
    if (previewEl) previewEl.textContent = parts.length ? parts.join(' · ') : (selected.length ? 'No shared business actions for current selection' : 'Select rows to preview supported actions');
    if (actionEl && submitEl) {
      const chosen = actionEl.value;
      const allowed = ['focus-selected', 'open-alert-view', 'open-minimal-view'].includes(chosen) || actionCounts.has(chosen);
      submitEl.disabled = !selected.length || !allowed;
      submitEl.style.opacity = (!selected.length || !allowed) ? '0.55' : '1';
    }
  };
  boxes.forEach((box)=>box.addEventListener('change', updatePreview));
  const setBoardImportStatus = (message, kind) => {
    if (!boardImportStatus) return;
    boardImportStatus.textContent = message;
    boardImportStatus.style.color = kind === 'error' ? '#b91c1c' : kind === 'success' ? '#166534' : '#475467';
  };
  const normalizeImportHeader = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, '_');
  const parseBoardWorkbook = async (file) => {
    const buffer = await file.arrayBuffer();
    if (!window.XLSX) throw new Error('Excel parser is not loaded yet. Reload page rồi thử lại.');
    const workbook = window.XLSX.read(buffer, { type: 'array', cellDates: false });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error('File Excel không có sheet nào để import.');
    const rows = window.XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: '', raw: false });
    if (!rows.length) throw new Error('File Excel đang trống.');
    const normalizedHeaders = (rows[0] || []).map(normalizeImportHeader);
    const missingHeaders = BOARD_IMPORT_HEADERS.filter((header) => !normalizedHeaders.includes(header));
    if (missingHeaders.length) throw new Error('Header sai template BOARD_CASES_V1. Thiếu: ' + missingHeaders.join(', '));
    const mappedRows = rows.slice(1).map((cells) => {
      const row = {};
      BOARD_IMPORT_HEADERS.forEach((header) => {
        const index = normalizedHeaders.indexOf(header);
        row[header] = index >= 0 ? String(cells[index] || '').trim() : '';
      });
      return row;
    }).filter((row) => Object.values(row).some(Boolean));
    if (!mappedRows.length) throw new Error('Không tìm thấy data row hợp lệ dưới header.');
    return mappedRows;
  };
  const createBoardImportPreview = async (file, targetStage) => {
    const rows = await parseBoardWorkbook(file);
    const res = await fetch('/imports/template/create-async', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ templateKey: BOARD_IMPORT_TEMPLATE_KEY, fileName: file.name, rows, targetStage })
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.ok || !payload?.data?.id) throw new Error(payload?.error?.message || 'Không tạo được preview batch.');
    return { batchId: payload.data.id, rowCount: rows.length };
  };
  const loadJson = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; } catch { return fallback; }
  };
  const saveJson = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  };
  const highlightName = (label, q) => {
    if (!q) return label;
    const lower = label.toLowerCase();
    const idx = lower.indexOf(q);
    if (idx === -1) return label;
    return label.slice(0, idx) + '<mark>' + label.slice(idx, idx + q.length) + '</mark>' + label.slice(idx + q.length);
  };
  ${buildInlineEditorScript()}
  const renderFavorites = () => {
    const pins = loadJson(STORAGE_PINS, SERVER_PINS);
    workspacePins.forEach((pin)=>{
      const key = pin.getAttribute('data-workspace-pin');
      pin.classList.toggle('active', pins.includes(key));
    });
  };
  const applySearch = () => {
    const q = (workspaceSearchInput?.value || '').trim().toLowerCase();
    let visibleCount = 0;
    workspaceItems.forEach((item)=>{
      const name = item.getAttribute('data-workspace-name') || '';
      const label = item.getAttribute('data-workspace-label') || '';
      const show = !q || name.includes(q);
      item.style.display = show ? '' : 'none';
      const labelEl = item.querySelector('.workspace-item-label');
      if (labelEl) labelEl.innerHTML = highlightName(label, q);
      if (show) visibleCount += 1;
    });
    workspaceGroupEls.forEach((group)=>{
      const hasVisible = Array.from(group.querySelectorAll('[data-workspace-item]')).some((item)=>item.style.display !== 'none');
      group.style.display = hasVisible ? '' : 'none';
    });
    if (workspaceEmpty) workspaceEmpty.style.display = visibleCount ? 'none' : 'block';
  };
  const groupState = loadJson(STORAGE_GROUPS, {});
  const bindWorkspaceUi = () => {
    workspaceItems = Array.from(document.querySelectorAll('[data-workspace-item]'));
    workspaceGroupEls = Array.from(document.querySelectorAll('[data-workspace-group]'));
    workspaceToggles = Array.from(document.querySelectorAll('[data-workspace-toggle]'));
    workspacePins = Array.from(document.querySelectorAll('[data-workspace-pin]'));
    const savedScrollTop = Number(sessionStorage.getItem(STORAGE_MENU_SCROLL) || '0');
    workspaceToggles.forEach((toggle)=>{
      if (toggle.dataset.bound === '1') return;
      toggle.dataset.bound = '1';
      const key = toggle.getAttribute('data-workspace-toggle');
      const list = document.querySelector('[data-workspace-list="' + key + '"]');
      if (!list) return;
      const open = groupState[key] !== false;
      list.style.display = open ? '' : 'none';
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      const chevron = toggle.querySelector('.workspace-group-chevron');
      if (chevron) chevron.textContent = open ? '▾' : '▸';
      toggle.addEventListener('click', ()=>{
        const hidden = list.style.display === 'none';
        list.style.display = hidden ? '' : 'none';
        toggle.setAttribute('aria-expanded', hidden ? 'true' : 'false');
        if (chevron) chevron.textContent = hidden ? '▾' : '▸';
        groupState[key] = hidden;
        saveJson(STORAGE_GROUPS, groupState);
      });
    });
    workspacePins.forEach((pin)=>{
      if (pin.dataset.bound === '1') return;
      pin.dataset.bound = '1';
      pin.addEventListener('click', (event)=>{
        event.preventDefault();
        event.stopPropagation();
        const key = pin.getAttribute('data-workspace-pin');
        const pins = loadJson(STORAGE_PINS, SERVER_PINS);
        const next = pins.includes(key) ? pins.filter((item)=>item !== key) : [...pins, key];
        saveJson(STORAGE_PINS, next);
        fetch('/api/workspace-favorites', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pins: next }) }).catch(() => {});
        renderFavorites();
      });
    });
    workspaceItems.forEach((item)=>{
      if (item.dataset.scrollBound === '1') return;
      item.dataset.scrollBound = '1';
      item.addEventListener('click', ()=>{
        const scrollHost = sidebarEl || workspaceMenuCard;
        if (scrollHost) {
          sessionStorage.setItem(STORAGE_MENU_SCROLL, String(scrollHost.scrollTop || 0));
        }
      });
    });
    const scrollHost = sidebarEl || workspaceMenuCard;
    if (scrollHost) {
      scrollHost.scrollTop = savedScrollTop;
      if (!scrollHost.dataset.scrollListenerBound) {
        scrollHost.dataset.scrollListenerBound = '1';
        scrollHost.addEventListener('scroll', ()=>{
          sessionStorage.setItem(STORAGE_MENU_SCROLL, String(scrollHost.scrollTop || 0));
        }, { passive: true });
      }
    }
    renderFavorites();
    applySearch();
  };
  bindWorkspaceUi();
  if (boardImportTriggers.length && boardImportInput) {
    boardImportTriggers.forEach((trigger) => trigger.addEventListener('click', () => {
      activeBoardImportTarget = {
        stage: trigger.getAttribute('data-target-stage') || 'INTAKE',
        label: trigger.getAttribute('data-target-stage-label') || trigger.textContent.trim() || 'Selected lane',
      };
      boardImportInput.value = '';
      setBoardImportStatus('BOARD_CASES_V1 → Target stage: ' + activeBoardImportTarget.label + ' · chọn file .xlsx đúng header rồi Đệ tạo preview batch và mở ngay batch detail.');
      boardImportInput.click();
    }));
    boardImportInput.addEventListener('change', async () => {
      const file = boardImportInput.files && boardImportInput.files[0];
      if (!file) return;
      if (!/\.xlsx$/i.test(file.name)) {
        setBoardImportStatus('Chỉ hỗ trợ file .xlsx cho flow này.', 'error');
        return;
      }
      boardImportTriggers.forEach((trigger) => { trigger.disabled = true; });
      setBoardImportStatus('Đang parse Excel và tạo preview batch cho lane ' + activeBoardImportTarget.label + '…');
      try {
        const result = await createBoardImportPreview(file, activeBoardImportTarget.stage);
        setBoardImportStatus('Đã tạo preview batch từ ' + result.rowCount + ' rows → target stage ' + activeBoardImportTarget.label + '. Đang mở batch detail…', 'success');
        window.location.href = '/?section=operations&page=imports&batchId=' + encodeURIComponent(result.batchId) + '&targetStage=' + encodeURIComponent(activeBoardImportTarget.stage) + '&flash=' + encodeURIComponent('Import preview batch created') + '&type=success';
      } catch (error) {
        setBoardImportStatus(error.message || 'Import Excel failed.', 'error');
      } finally {
        boardImportTriggers.forEach((trigger) => { trigger.disabled = false; });
      }
    });
  }
  window.addEventListener('beforeunload', ()=>{
    const scrollHost = sidebarEl || workspaceMenuCard;
    if (scrollHost) {
      sessionStorage.setItem(STORAGE_MENU_SCROLL, String(scrollHost.scrollTop || 0));
    }
  });
  const adminList = document.getElementById('workspace-admin-list');
  const adminStatus = document.getElementById('workspace-admin-status');
  const syncWorkspaceButtons = () => {
    if (!adminList) return;
    const cards = Array.from(adminList.querySelectorAll('[data-workspace-group-card]'));
    cards.forEach((card, index) => {
      const up = card.querySelector('[data-workspace-move="up"]');
      const down = card.querySelector('[data-workspace-move="down"]');
      if (up) up.disabled = index === 0;
      if (down) down.disabled = index === cards.length - 1;
    });
  };
  if (adminList) {
    let dragCard = null;
    const updateClientCounts = () => {
      adminList.querySelectorAll('[data-workspace-group-card]').forEach((card) => {
        const count = card.querySelectorAll('input[type="checkbox"][name^="groupClients:"]:checked').length;
        const countEl = card.querySelector('[data-client-count]');
        if (countEl) countEl.textContent = String(count);
      });
    };
    const moveClientToGroup = (clientId, targetGroupId) => {
      if (!clientId || !targetGroupId) return;
      adminList.querySelectorAll('input[type="checkbox"][name^="groupClients:"][value="' + clientId + '"]').forEach((box) => {
        box.checked = box.name === 'groupClients:' + targetGroupId;
        const row = box.closest('.workspace-client-row');
        if (row) row.classList.toggle('active', box.checked);
      });
      adminList.querySelectorAll('[data-client-target="' + clientId + '"]').forEach((el) => { el.value = ''; });
      updateClientCounts();
      if (adminStatus) adminStatus.textContent = 'Client moved locally. Save commits changes.';
    };
    const wireClientMovers = () => {
      adminList.querySelectorAll('[data-client-target]').forEach((select) => {
        select.onchange = () => {
          moveClientToGroup(select.getAttribute('data-client-target'), select.value);
        };
      });
      let dragClientId = null;
      adminList.querySelectorAll('.workspace-client-row').forEach((row) => {
        row.addEventListener('dragstart', () => {
          dragClientId = row.getAttribute('data-client-id');
          row.classList.add('dragging');
        });
        row.addEventListener('dragend', () => {
          row.classList.remove('dragging');
          dragClientId = null;
        });
      });
      adminList.querySelectorAll('[data-workspace-group-card]').forEach((groupCard) => {
        groupCard.addEventListener('dragover', (event) => {
          if (!dragClientId) return;
          event.preventDefault();
          groupCard.classList.add('drag-target');
        });
        groupCard.addEventListener('dragleave', () => {
          groupCard.classList.remove('drag-target');
        });
        groupCard.addEventListener('drop', (event) => {
          if (!dragClientId) return;
          event.preventDefault();
          groupCard.classList.remove('drag-target');
          moveClientToGroup(dragClientId, groupCard.getAttribute('data-group-id'));
        });
      });
      adminList.querySelectorAll('input[type="checkbox"][name^="groupClients:"]').forEach((box) => {
        box.onchange = () => {
          const row = box.closest('.workspace-client-row');
          if (row) row.classList.toggle('active', box.checked);
          updateClientCounts();
        };
      });
    };
    adminList.querySelectorAll('[data-workspace-group-card]').forEach((card) => {
      card.addEventListener('dragstart', () => {
        dragCard = card;
        card.classList.add('dragging');
        if (adminStatus) adminStatus.textContent = 'Dragging workspace… drop to reorder.';
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        dragCard = null;
        syncWorkspaceButtons();
        if (adminStatus) adminStatus.textContent = 'Order updated locally. Save commits changes.';
      });
      card.addEventListener('dragover', (event) => {
        event.preventDefault();
        if (!dragCard || dragCard === card) return;
        const rect = card.getBoundingClientRect();
        const after = event.clientY > rect.top + rect.height / 2;
        adminList.insertBefore(dragCard, after ? card.nextSibling : card);
      });
      card.querySelectorAll('[data-workspace-move]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const dir = btn.getAttribute('data-workspace-move');
          if (dir === 'up' && card.previousElementSibling) adminList.insertBefore(card, card.previousElementSibling);
          if (dir === 'down' && card.nextElementSibling) adminList.insertBefore(card.nextElementSibling, card);
          syncWorkspaceButtons();
          if (adminStatus) adminStatus.textContent = 'Order updated locally. Save commits changes.';
        });
      });
    });
    syncWorkspaceButtons();
    wireClientMovers();
    updateClientCounts();
  }
  const adminForm = document.getElementById('workspace-admin-form');
  const adminSave = document.getElementById('workspace-admin-save');
  const adminToast = document.getElementById('workspace-admin-toast');
  let previousWorkspaceMenuSnapshot = null;
  const showAdminToast = (message, kind = 'success', actionHtml = '') => {
    if (!adminToast) return;
    adminToast.innerHTML = '<span>' + message + '</span>' + actionHtml;
    adminToast.className = 'workspace-toast ' + kind;
    adminToast.hidden = false;
    clearTimeout(showAdminToast._t);
    showAdminToast._t = setTimeout(() => { adminToast.hidden = true; }, 2600);
  };
  if (adminForm && adminSave) {
    adminForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      adminSave.disabled = true;
      adminSave.textContent = 'Saving…';
      if (adminStatus) adminStatus.textContent = 'Saving workspace menu…';
      try {
        const formData = new FormData(adminForm);
        const values = {};
        for (const [key, value] of formData.entries()) {
          if (Object.prototype.hasOwnProperty.call(values, key)) {
            values[key] = Array.isArray(values[key]) ? [...values[key], value] : [values[key], value];
          } else {
            values[key] = value;
          }
        }
        const groupIds = Array.isArray(values.groupIds) ? values.groupIds : values.groupIds ? [values.groupIds] : [];
        const groupLabels = Array.isArray(values.groupLabels) ? values.groupLabels : values.groupLabels ? [values.groupLabels] : [];
        const groupColors = Array.isArray(values.groupColors) ? values.groupColors : values.groupColors ? [values.groupColors] : [];
        const deleteGroupIds = new Set(Array.isArray(values.deleteGroupIds) ? values.deleteGroupIds : values.deleteGroupIds ? [values.deleteGroupIds] : []);
        const groups = groupIds.map((id, index) => ({
          id,
          label: groupLabels[index] || ('Workspace ' + (index + 1)),
          color: groupColors[index] || null,
          clientIds: (() => {
            const raw = values['groupClients:' + id];
            return Array.isArray(raw) ? raw : raw ? [raw] : [];
          })(),
        })).filter((group) => group.label && group.clientIds.length && !deleteGroupIds.has(group.id));
        if (values.newGroupLabel) {
          groups.push({
            id: 'group-' + Date.now(),
            label: values.newGroupLabel,
            color: values.newGroupColor || null,
            clientIds: Array.isArray(values.newGroupClients) ? values.newGroupClients : values.newGroupClients ? [values.newGroupClients] : [],
          });
        }
        previousWorkspaceMenuSnapshot = { groups: Array.from(document.querySelectorAll('#workspace-admin-list [data-workspace-group-card]')).map((card, index) => ({ id: card.getAttribute('data-group-id'), label: card.querySelector('input[name="groupLabels"]')?.value || ('Workspace ' + (index + 1)), color: card.querySelector('input[name="groupColors"]')?.value || null, clientIds: Array.from(card.querySelectorAll('input[type="checkbox"][name^="groupClients:"]:checked')).map((box) => box.value) })).filter((group) => group.label && group.clientIds.length) };
        const res = await fetch('/api/workspace-menu', {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ groups }),
        });
        const payload = await res.json().catch(() => null);
        if (!res.ok) throw new Error(payload?.error?.message || 'Failed to save workspace menu');
        if (adminStatus) adminStatus.textContent = 'Saved. Workspace menu is up to date.';
        adminSave.textContent = 'Saved';
        const groupsWrap = document.getElementById('workspace-menu-groups');
        const menuCard = document.getElementById('workspace-menu-card');
        const titleEl = document.getElementById('workspace-menu-title');
        const activeClientId = menuCard?.getAttribute('data-active-client-id') || '';
        const existingCounts = new Map(Array.from(document.querySelectorAll('[data-workspace-item]')).map((item) => [item.getAttribute('data-workspace-key'), item.querySelector('.workspace-item-meta')?.textContent || '0']));
        const data = payload?.data || {};
        if (groupsWrap && Array.isArray(data.groups)) {
          const nextGroups = data.groups.filter((group) => (group.clients || []).length);
          groupsWrap.innerHTML = nextGroups.map((group) => {
            const gid = group.id || group.label;
            const boards = group.clients || [];
            return '<div class="workspace-group" data-workspace-group="' + gid + '">' +
              '<button type="button" class="workspace-group-head" data-workspace-toggle="' + gid + '" aria-expanded="true">' +
              '<span class="workspace-group-chevron">▾</span>' +
              '<span class="workspace-group-dot" style="background:' + (group.color || '#60a5fa') + '"></span>' +
              '<span>' + (group.label || 'Workspace') + '</span>' +
              '<span class="workspace-group-count">' + boards.length + '</span>' +
              '</button>' +
              '<div class="workspace-group-list" data-workspace-list="' + gid + '">' +
              boards.map((board) => '<a class="workspace-item ' + (activeClientId === board.id ? 'active' : '') + '" data-workspace-item data-workspace-key="' + board.id + '" data-workspace-name="' + String(board.name || '').toLowerCase() + '" data-workspace-label="' + (board.name || '') + '" href="/?section=operations&clientId=' + board.id + '">' +
                '<button type="button" class="workspace-pin" data-workspace-pin="' + board.id + '" aria-label="Pin ' + (board.name || '') + '">★</button>' +
                '<span class="workspace-item-dot" style="background:' + (group.color || '#60a5fa') + '"></span>' +
                '<span class="workspace-item-label">' + (board.name || '') + '</span>' +
                '<span class="workspace-item-meta">' + (existingCounts.get(board.id) || '0') + '</span>' +
              '</a>').join('') + '</div></div>';
          }).join('');
          if (titleEl) {
            const activeGroup = nextGroups.find((group) => (group.clients || []).some((client) => client.id === activeClientId));
            titleEl.textContent = activeGroup?.label || nextGroups[0]?.label || 'Workspace';
          }
          if (menuCard && !nextGroups.some((group) => (group.clients || []).some((client) => client.id === activeClientId))) {
            menuCard.setAttribute('data-active-client-id', '');
          }
          bindWorkspaceUi();
        }
        showAdminToast('Workspace menu saved', 'success', previousWorkspaceMenuSnapshot?.groups?.length ? '<button type="button" class="workspace-toast-action" id="workspace-undo-save">Undo</button>' : '');
        const undoBtn = document.getElementById('workspace-undo-save');
        if (undoBtn && previousWorkspaceMenuSnapshot) {
          undoBtn.onclick = async () => {
            try {
              adminStatus.textContent = 'Undoing workspace menu change…';
              const undoRes = await fetch('/api/workspace-menu', {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(previousWorkspaceMenuSnapshot),
              });
              const undoPayload = await undoRes.json().catch(() => null);
              if (!undoRes.ok) throw new Error(undoPayload?.error?.message || 'Undo failed');
              showAdminToast('Workspace menu restored', 'success');
              setTimeout(() => { window.location.search = '?section=operations&panel=workspace-admin'; }, 300);
            } catch (err) {
              showAdminToast(err.message || 'Undo failed', 'error');
            }
          };
        }
        adminSave.disabled = false;
        adminSave.textContent = 'Save workspace menu';
      } catch (err) {
        adminSave.disabled = false;
        adminSave.textContent = 'Save workspace menu';
        if (adminStatus) adminStatus.textContent = err.message || 'Save failed';
        showAdminToast(err.message || 'Save failed', 'error');
      }
    });
  }
  document.querySelectorAll('[data-quick-case-form]').forEach((form) => {
    if (form.dataset.bound === '1') return;
    form.dataset.bound = '1';
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const statusEl = form.querySelector('[data-quick-case-status]');
      const bookingId = form.getAttribute('data-booking-id');
      const body = new URLSearchParams(new FormData(form));
      try {
        if (statusEl) statusEl.textContent = 'Saving…';
        const res = await fetch('/api/booking-jobs/' + bookingId, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            coordinatorUserId: body.get('coordinatorUserId') || null,
            raPtOwnerUserId: body.get('raPtOwnerUserId') || null,
            currentOwnerUserId: body.get('currentOwnerUserId') || null,
            leadInspectorId: body.get('leadInspectorId') || null,
            inspectionDateLast: body.get('inspectionDateLast') || null,
            nextAction: body.get('nextAction') || null,
          }),
        });
        const payload = await res.json().catch(() => null);
        if (!res.ok) throw new Error(payload?.error?.message || 'Save failed');
        if (statusEl) statusEl.textContent = 'Saved';
        const nextAction = form.querySelector('[data-quick-next-action]')?.value || '—';
        const preview = document.querySelector('.preview-sample');
        if (preview) preview.textContent = nextAction;
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message || 'Save failed';
      }
    });
  });
  document.querySelectorAll('[data-master-data-form]').forEach((form) => {
    if (form.dataset.bound === '1') return;
    form.dataset.bound = '1';
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const statusEl = form.querySelector('[data-master-data-status]');
      const submitter = event.submitter;
      const action = submitter?.getAttribute('formaction') || form.getAttribute('action');
      const method = (submitter?.getAttribute('formmethod') || form.getAttribute('method') || 'POST').toUpperCase();
      const body = new URLSearchParams(new FormData(form));
      try {
        if (statusEl) statusEl.textContent = action.includes('archive') ? 'Archiving…' : 'Saving…';
        const res = await fetch(action, { method, headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: body.toString() });
        if (!res.ok) throw new Error('Save failed');
        if (statusEl) statusEl.textContent = action.includes('archive') ? 'Archived' : 'Saved';
        setTimeout(() => { window.location.reload(); }, 250);
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message || 'Save failed';
      }
    });
  });
  document.querySelectorAll('[data-picker-create]').forEach((button) => {
    if (button.dataset.bound === '1') return;
    button.dataset.bound = '1';
    button.addEventListener('click', () => {
      const href = button.getAttribute('data-create-href');
      if (href) window.location.href = href;
    });
  });
  document.querySelectorAll('[data-picker-select]').forEach((select) => {
    if (select.dataset.createBound === '1') return;
    select.dataset.createBound = '1';
    select.addEventListener('change', () => {
      if (select.value !== '__create_new__') return;
      const createOption = select.querySelector('option[value="__create_new__"]');
      const href = createOption?.getAttribute('data-create-href');
      if (href) window.location.href = href;
    });
    const shell = select.closest('.entity-picker-shell');
    const valueEl = shell?.querySelector('[data-picker-value]');
    const metaEl = shell?.querySelector('[data-picker-meta]');
    const selectedOption = select.selectedOptions?.[0];
    const placeholderText = select.querySelector('option[value=""]')?.textContent || 'Select';
    const selectedText = selectedOption?.textContent?.trim() || '';
    const needsHydrate = select.name === 'clientId' && select.value && (!selectedText || selectedText === placeholderText);
    if (!needsHydrate) return;
    fetch('/api/clients/' + encodeURIComponent(select.value))
      .then((res) => res.ok ? res.json() : null)
      .then((payload) => {
        const client = payload?.data;
        if (!client) return;
        const label = client.name || client.id;
        const meta = [client.country, client.contactName || client.contactEmail || client.contactPhone].filter(Boolean).join(' · ') || 'Client record';
        let option = Array.from(select.options).find((item) => item.value === select.value);
        if (!option) {
          option = document.createElement('option');
          option.value = select.value;
          select.appendChild(option);
        }
        option.textContent = label;
        option.setAttribute('data-picker-meta', meta);
        select.value = client.id;
        if (valueEl) valueEl.textContent = label || placeholderText;
        if (metaEl) metaEl.textContent = meta;
      })
      .catch(() => {});
  });
  const masterSearch = document.querySelector('[data-master-data-search]');
  if (masterSearch && masterSearch.dataset.bound !== '1') {
    masterSearch.dataset.bound = '1';
    masterSearch.addEventListener('input', () => {
      const q = String(masterSearch.value || '').trim().toLowerCase();
      document.querySelectorAll('[data-master-data-item]').forEach((item) => {
        const hay = item.getAttribute('data-searchable') || '';
        item.style.display = !q || hay.includes(q) ? '' : 'none';
      });
    });
  }
  if (workspaceSearchInput && workspaceSearchInput.dataset.bound !== '1') {
    workspaceSearchInput.dataset.bound = '1';
    workspaceSearchInput.addEventListener('input', applySearch);
  }
  renderFavorites();
  applySearch();
  Array.from(document.querySelectorAll('.select-all-group')).forEach((master)=>{
    master.addEventListener('change', ()=>{
      const table = master.closest('table');
      if (!table) return;
      table.querySelectorAll('input[name="selected"]').forEach((box)=>{ box.checked = master.checked; });
      updatePreview();
    });
  });
  if (actionEl) actionEl.addEventListener('change', updatePreview);
  const LANE_STATE_KEY = 'cargo.board.lane-collapse.v1';
  const readLaneState = () => {
    try { return JSON.parse(localStorage.getItem(LANE_STATE_KEY) || '{}') || {}; } catch { return {}; }
  };
  const writeLaneState = (value) => {
    try { localStorage.setItem(LANE_STATE_KEY, JSON.stringify(value)); } catch {}
  };
  const applyLaneExpanded = (wrap, button, expanded, state) => {
    if (!wrap || !button) return;
    wrap.classList.toggle('is-expanded', expanded);
    button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    const label = button.querySelector('.lane-toggle-label');
    if (label) label.textContent = expanded ? 'Collapse' : 'Show more';
    const count = button.querySelector('.lane-toggle-count');
    if (count) {
      const totalRows = Number(wrap.querySelectorAll('tbody tr.board-row').length || 0);
      const hiddenRows = Math.max(totalRows - 5, 0);
      count.textContent = expanded ? (String(totalRows) + ' rows') : ('+' + String(hiddenRows));
    }
    const laneId = button.getAttribute('data-lane-toggle');
    if (laneId) {
      state[laneId] = expanded;
      writeLaneState(state);
    }
  };
  const laneState = readLaneState();
  document.querySelectorAll('[data-lane-toggle]').forEach((button) => {
    if (button.dataset.bound === '1') return;
    button.dataset.bound = '1';
    const laneId = button.getAttribute('data-lane-toggle');
    const wrap = laneId ? document.getElementById(laneId) : null;
    if (wrap && laneState[laneId]) applyLaneExpanded(wrap, button, true, laneState);
    button.addEventListener('click', () => {
      const laneWrap = laneId ? document.getElementById(laneId) : null;
      if (!laneWrap) return;
      const expanded = !laneWrap.classList.contains('is-expanded');
      applyLaneExpanded(laneWrap, button, expanded, laneState);
    });
  });
  const expandAllBtn = document.querySelector('[data-lane-expand-all]');
  if (expandAllBtn && expandAllBtn.dataset.bound !== '1') {
    expandAllBtn.dataset.bound = '1';
    expandAllBtn.addEventListener('click', () => {
      document.querySelectorAll('[data-lane-toggle]').forEach((button) => {
        const laneId = button.getAttribute('data-lane-toggle');
        const wrap = laneId ? document.getElementById(laneId) : null;
        applyLaneExpanded(wrap, button, true, laneState);
      });
    });
  }
  const collapseAllBtn = document.querySelector('[data-lane-collapse-all]');
  if (collapseAllBtn && collapseAllBtn.dataset.bound !== '1') {
    collapseAllBtn.dataset.bound = '1';
    collapseAllBtn.addEventListener('click', () => {
      document.querySelectorAll('[data-lane-toggle]').forEach((button) => {
        const laneId = button.getAttribute('data-lane-toggle');
        const wrap = laneId ? document.getElementById(laneId) : null;
        applyLaneExpanded(wrap, button, false, laneState);
      });
    });
  }
  document.querySelectorAll('tr.board-row').forEach((row)=>{
    row.addEventListener('click', (event)=>{
      if (event.target.closest('a, button, input, select, textarea, label, summary, details, form')) return;
      const href = row.getAttribute('data-href');
      if (href) window.location.href = href;
    });
  });
  updatePreview();
})();
</script>${activeSection === 'payments' ? (() => { const paymentSearch = String(af.q || '').toLowerCase(); const paymentStatus = af.paymentStatus || ''; const rows = filteredPaymentRows.filter((row) => (!paymentStatus || row.requestStatus === paymentStatus) && (!paymentSearch || [row.requestNo, row.id, row.bookingJob?.bookingNumber, row.inspector?.fullName].filter(Boolean).some((value) => String(value).toLowerCase().includes(paymentSearch)))); const summaryCards = renderSummaryMetricCards([{ label: 'Draft', value: rows.filter((row) => row.requestStatus === 'DRAFT').length }, { label: 'Pending coordinator', value: rows.filter((row) => row.requestStatus === 'PENDING_COORDINATOR_REVIEW').length }, { label: 'Pending finance', value: rows.filter((row) => row.requestStatus === 'PENDING_FINANCE_REVIEW').length }, { label: 'Approved', value: rows.filter((row) => row.requestStatus === 'APPROVED').length }, { label: 'Paid', value: rows.filter((row) => row.requestStatus === 'PAID').length }]); const tableBody = renderPaymentQueueTable(rows, activeClientId, selectedPayment?.id || ''); return renderQueueShell({ eyebrow: 'Payments tab', title: 'Board-linked payment queue', subtitle: 'Payment review remains attached to the selected board scope.', chips: [{ label: 'Queue', active: true }, { label: selectedPayment ? 'Focused detail open' : 'Side detail' , active: !!selectedPayment }], metrics: [{ label: 'Board scope', value: boardTitleMeta }, { label: 'Visible requests', value: rows.length }, { label: 'Pending review', value: rows.filter((row) => ['PENDING_COORDINATOR_REVIEW','PENDING_FINANCE_REVIEW'].includes(row.requestStatus)).length }, { label: 'Focused request', value: selectedPayment?.requestNo || 'None' }, { label: 'Paid', value: rows.filter((row) => row.requestStatus === 'PAID').length }], actionBar: renderQueueActionBar([{ label: 'Main table', href: buildBoardHref('operations', activeClientId) }, { label: 'Config', href: buildBoardHref('operations', activeClientId, { panel: 'manage-columns' }) }]), summaryCards, tableTitle: 'Payment requests', tableHead: ['Request', 'Booking', 'Inspector', 'Status', 'Requested', 'Approved', 'Actions'], tableBody, emptyMessage: 'No payment requests found' }); })() : ''}${activeSection === 'alerts' ? (() => { const visibleAlerts = filteredAlertRows; const summaryCards = renderSummaryMetricCards([{ label: 'Open', value: alertSummary.data.totals.open }, { label: 'Acknowledged', value: alertSummary.data.totals.acknowledged }, { label: 'Resolved', value: alertSummary.data.totals.resolved }, { label: 'Critical', value: alertSummary.data.severity.criticalOpen }, { label: 'High', value: alertSummary.data.severity.highOpen }]); const tableBody = renderAlertQueueTable(visibleAlerts, activeSection, selectedAlert?.id || ''); return renderQueueShell({ eyebrow: 'Alerts tab', title: 'Board-linked alert queue', subtitle: 'Exceptions are shown as a focused secondary board, still tied to the current board scope.', chips: [{ label: 'Alert list', active: true }, { label: selectedAlert ? 'Focused detail open' : 'Side detail', active: !!selectedAlert }], metrics: [{ label: 'Board scope', value: boardTitleMeta }, { label: 'Visible alerts', value: visibleAlerts.length }, { label: 'Critical + High', value: visibleAlerts.filter((row) => ['CRITICAL','HIGH'].includes(row.severity)).length }, { label: 'Focused alert', value: selectedAlert?.title || 'None' }, { label: 'Open', value: visibleAlerts.filter((row) => row.status === 'OPEN').length }], actionBar: renderQueueActionBar([{ label: 'Main table', href: buildBoardHref('operations', activeClientId) }, { label: 'Payments', href: buildBoardHref('payments', activeClientId) }]), summaryCards, tableTitle: 'Prioritized alerts', tableHead: ['Alert', 'Severity / priority', 'Status', 'Type', 'Entity', 'Detected', 'By'], tableBody, emptyMessage: 'No alerts match current filters' }); })() : ''}${(manageColumns?.open || columnBuilder?.open) ? `<div class="summary-grid section"><div class="card"><h2>Board config utility</h2><div class="sub">Configuration is now treated as a utility layer attached to the main board.</div></div><div class="card"><div class="label">Saved views</div><div class="metric">${esc(savedViews.length)}</div></div><div class="card"><div class="label">Custom columns</div><div class="metric">${esc(customColumns.length)}</div></div><div class="card"><div class="label">Visible columns</div><div class="metric">${esc(mergedColumnDefs.filter((col) => col.key !== 'select' && !hiddenColumns.has(col.key) && !col.hiddenByDefault).length)}</div></div></div>` : ''}</main></div></body></html>`;
}

function renderNewCasePage(newCase = {}, flash = null) {
  if (!newCase?.open) {
    return '<div class="card"><h2>Create New Case</h2><div class="sub">New Case is not available in the current context.</div></div>';
  }
  const values = newCase.values || {};
  const step = String(newCase.step || '1');
  const clients = newCase.clients || [];
  const inspectors = newCase.inspectors || [];
  const clientPartners = newCase.clientPartners || [];
  const clientLocations = newCase.clientLocations || [];
  const errors = newCase.errors || {};
  const errorFor = (field) => (errors[field] || []).map((msg) => `<div class="field-error">${esc(msg)}</div>`).join('');
  const selectedClient = clients.find((client) => client.id === (values.clientId || '')) || null;
  const roleName = (id, collection, key = 'fullName') => collection.find((item) => item.id === id)?.[key] || '';
  const selectedPartner = clientPartners.find((item) => item.id === values.partnerId) || null;
  const selectedLocation = clientLocations.find((item) => item.id === values.locationId) || null;
  const reviewSupplier = values.supplierName || selectedPartner?.companyName || '';
  const reviewLocation = selectedLocation?.locationName || '';
  const readinessItems = [
    { label: 'Client', value: selectedClient?.name || '', ready: Boolean(selectedClient?.name) },
    { label: 'Booking no', value: values.bookingNumber || '', ready: Boolean(values.bookingNumber) },
    { label: 'Supplier', value: reviewSupplier || '', ready: Boolean(reviewSupplier) },
    { label: 'Location', value: reviewLocation || '', ready: Boolean(reviewLocation) },
    { label: 'Shipment type', value: values.shipmentType || '', ready: Boolean(values.shipmentType) },
    { label: 'Owner', value: userLookupFromPools(selectedClient).get(values.currentOwnerUserId)?.fullName || '', ready: Boolean(values.currentOwnerUserId) },
    { label: 'Inspector', value: roleName(values.leadInspectorId, inspectors), ready: Boolean(values.leadInspectorId) },
  ];
  const readyCount = readinessItems.filter((item) => item.ready).length;
  const readinessTone = readyCount >= 5 ? 'ready' : readyCount >= 3 ? 'warm' : 'needs-work';
  const clientItems = clients.map((client) => ({ id: client.id, label: client.name, meta: [client.country, client.contactName || client.contactEmail || client.contactPhone].filter(Boolean).join(' · ') || 'Client record' }));
  const partnerItems = clientPartners.filter((item) => item.clientId === (values.clientId || '') && item.status !== 'INACTIVE').map((item) => ({ id: item.id, label: `${item.companyName}${item.contactPerson ? ` · ${item.contactPerson}` : ''}`, meta: [item.partnerType, item.country, item.city].filter(Boolean).join(' · ') || 'Partner record' }));
  const locationItems = clientLocations.filter((item) => item.clientId === (values.clientId || '') && item.status !== 'INACTIVE' && (!values.partnerId || !item.partnerId || item.partnerId === values.partnerId)).map((item) => ({ id: item.id, label: `${item.locationName}${item.locationType ? ` · ${item.locationType}` : ''}`, partnerId: item.partnerId || '', meta: [item.city, item.country, item.personInCharge].filter(Boolean).join(' · ') || 'Location record' }));
  const mapPoolUsers = (items = []) => items.map((user) => ({ id: user.id, label: `${user.fullName}${user.title ? ` · ${user.title}` : user.role ? ` · ${user.role}` : ''}`, meta: user.email || user.title || user.role || 'Internal user' }));
  const ownershipPools = selectedClient?.ownershipPools || {};
  const coordinatorItems = mapPoolUsers(ownershipPools.coordinators?.users || []);
  const raPtItems = mapPoolUsers(ownershipPools.raPtOwners?.users || []);
  const ownerItems = mapPoolUsers(ownershipPools.currentOwners?.users || []);
  const inspectorItems = inspectors.map((inspector) => ({ id: inspector.id, label: `${inspector.fullName}${inspector.country ? ` · ${inspector.country}` : ''}`, meta: [inspector.city, inspector.email].filter(Boolean).join(' · ') || 'Inspector record' }));
  const simpleSelectField = (label, name, selectedValue, items, placeholder, helpText = '') => `<label class="field-stack simple-select-field"><div class="label">${label}</div><select name="${name}"><option value="">${esc(placeholder)}</option>${items.map((item) => `<option value="${esc(item.id)}" ${selectedValue === item.id ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}</select>${helpText ? `<div class="field-help">${esc(helpText)}</div>` : ''}</label>`;
  const baseFields = `
    ${simpleSelectField('Client', 'clientId', values.clientId, clientItems, 'Select client', selectedClient ? `Selected client: ${selectedClient.name}` : 'Choose client first to infer context.')}${errorFor('clientId')}
    <label class="field-stack"><div class="label">PO</div><input name="poNumber" value="${esc(values.poNumber || '')}" placeholder="Order code from email" /></label>
    <label class="field-stack"><div class="label">Reference no</div><input name="referenceNo" value="${esc(values.referenceNo || '')}" placeholder="Optional external reference" /></label>`;
  const locationHelpText = !values.clientId ? 'Choose client first to unlock location suggestions.' : selectedPartner ? `Showing locations that match ${selectedPartner.companyName} or are usable across partners.` : locationItems.length ? 'Showing all active locations for this client. Pick a partner to narrow the list.' : 'No active location records found for this client yet.';
  const detailFields = step === '1' ? '' : `
    <div class="case-form-shell case-form-shell-detail case-form-stack">
      <div class="two-col">
        ${simpleSelectField('Supplier contact', 'partnerId', values.partnerId, partnerItems, values.clientId ? (partnerItems.length ? 'Select supplier / FF contact' : 'No supplier data for this client') : 'Choose client first', !values.clientId ? 'Pick client first to load supplier data.' : partnerItems.length ? '' : 'This client currently has no active supplier / FF records. Use manual supplier text below.')}
        ${simpleSelectField('Location', 'locationId', values.locationId, locationItems, values.clientId ? (locationItems.length ? 'Select location' : 'No location data for this client') : 'Choose client first', locationHelpText)}
      </div>
      <div class="two-col manual-fallback-row">
        <label class="field-stack"><div class="label">Manual supplier name</div><input name="supplierName" value="${esc(values.supplierName || '')}" placeholder="Type supplier when master data is missing" /></label>
        <label class="field-stack"><div class="label">Manual location name</div><input name="manualLocationName" value="${esc(values.manualLocationName || '')}" placeholder="Type location when master data is missing" /></label>
      </div>
      <div class="two-col">
        <label class="field-stack"><div class="label">Inspection date</div><input type="date" name="inspectionDateLast" value="${esc(values.inspectionDateLast || '')}" /></label>
        <label class="field-stack"><div class="label">Shipment type</div><input name="shipmentType" value="${esc(values.shipmentType || '')}" placeholder="FCL / LCL / Air" /></label>
      </div>
      <div class="two-col">
        <label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(values.country || selectedClient?.country || '')}" placeholder="Vietnam" /></label>
        <label class="field-stack"><div class="label">City</div><input name="city" value="${esc(values.city || '')}" placeholder="Ho Chi Minh City" /></label>
      </div>
      <div class="two-col">
        ${simpleSelectField('Coordinator', 'coordinatorUserId', values.coordinatorUserId, coordinatorItems, coordinatorItems.length ? 'Select coordinator' : 'No coordinator available', ownershipPools.coordinators?.source === 'client-assignment' ? 'Client-specific coordinator list.' : 'Using global coordinator fallback pool.')}
        ${simpleSelectField('RA/PT owner', 'raPtOwnerUserId', values.raPtOwnerUserId, raPtItems, raPtItems.length ? 'Select RA/PT owner' : 'No RA/PT owner available', ownershipPools.raPtOwners?.source === 'client-assignment' ? 'Client-specific RA/PT owner list.' : 'Using global RA/PT fallback pool.')}
      </div>
      <div class="two-col">
        ${simpleSelectField('Current owner', 'currentOwnerUserId', values.currentOwnerUserId, ownerItems, ownerItems.length ? 'Select current owner' : 'No current owner available', ownershipPools.currentOwners?.source === 'client-assignment' ? 'Client-specific owner list.' : 'Using global owner fallback pool.')}
        ${simpleSelectField('Lead inspector', 'leadInspectorId', values.leadInspectorId, inspectorItems, 'Select inspector later')}
      </div>
      <div class="two-col">
        <label class="field-stack"><div class="label">Remarks</div><textarea name="remarks" placeholder="Optional notes">${esc(values.remarks || '')}</textarea></label>
        <div></div>
      </div>
      <details class="case-more-details">
        <summary>More details</summary>
        <div class="case-more-details-body">
          <div class="two-col">
            <label class="field-stack"><div class="label">Booking date</div><input type="date" name="bookingDate" value="${esc(values.bookingDate || '')}" /></label>
            <label class="field-stack"><div class="label">Container Loading Date</div><input type="date" name="containerLoadingDate" value="${esc(values.containerLoadingDate || '')}" /></label>
          </div>
          <div class="two-col">
            <label class="field-stack"><div class="label">Cargo Ready Date</div><input type="date" name="cargoReadyDate" value="${esc(values.cargoReadyDate || '')}" /></label>
            <label class="field-stack"><div class="label">ETD</div><input type="date" name="etdAt" value="${esc(values.etdAt || '')}" /></label>
          </div>
          <div class="two-col">
            <label class="field-stack"><div class="label">Finding Status</div><select name="findingStatus"><option value="">Select finding status</option><option value="NO" ${values.findingStatus === 'NO' ? 'selected' : ''}>NO</option><option value="YES" ${values.findingStatus === 'YES' ? 'selected' : ''}>YES</option><option value="PENDING" ${values.findingStatus === 'PENDING' ? 'selected' : ''}>PENDING</option></select></label>
            <label class="field-stack"><div class="label">PO Status</div><select name="poStatus"><option value="">Select PO status</option><option value="NEW ASSIGNMENT" ${values.poStatus === 'NEW ASSIGNMENT' ? 'selected' : ''}>NEW ASSIGNMENT</option><option value="IN PROCESS" ${values.poStatus === 'IN PROCESS' ? 'selected' : ''}>IN PROCESS</option><option value="DONE" ${values.poStatus === 'DONE' ? 'selected' : ''}>DONE</option><option value="ON HOLD" ${values.poStatus === 'ON HOLD' ? 'selected' : ''}>ON HOLD</option></select></label>
          </div>
          <div class="two-col">
            <label class="field-stack"><div class="label">Container Status</div><select name="containerStatus"><option value="">Select container status</option><option value="Pending Loading" ${values.containerStatus === 'Pending Loading' ? 'selected' : ''}>Pending Loading</option><option value="Loaded" ${values.containerStatus === 'Loaded' ? 'selected' : ''}>Loaded</option><option value="In Transit" ${values.containerStatus === 'In Transit' ? 'selected' : ''}>In Transit</option><option value="Delivered" ${values.containerStatus === 'Delivered' ? 'selected' : ''}>Delivered</option></select></label>
            <label class="field-stack"><div class="label">OT</div><input name="otDuration" value="${esc(values.otDuration || '')}" placeholder="OT duration" /></label>
          </div>
          <div class="two-col">
            <label class="field-stack"><div class="label">Inspect Without Lot Details</div><label style="display:flex;align-items:center;gap:8px;"><input type="checkbox" name="canInspectWithoutLots" ${values.canInspectWithoutLots ? 'checked' : ''} style="width:auto;" /><span>Yes / enabled</span></label></label>
            <label class="field-stack"><div class="label">Certificates Required</div><label style="display:flex;align-items:center;gap:8px;"><input type="checkbox" name="requestCertificates" ${values.requestCertificates ? 'checked' : ''} style="width:auto;" /><span>Yes / requested</span></label></label>
          </div>
          <div class="two-col">
            <label class="field-stack"><div class="label">Report</div><label style="display:flex;align-items:center;gap:8px;"><input type="checkbox" name="reportCaptured" ${values.reportCaptured ? 'checked' : ''} style="width:auto;" /><span>Done / captured</span></label></label>
            <label class="field-stack"><div class="label">Document Category</div><input name="documentCategory" value="${esc(values.documentCategory || '')}" placeholder="Document category" /></label>
          </div>
          <div class="two-col">
            <label class="field-stack"><div class="label">Invoice</div><input name="invoiceNumber" value="${esc(values.invoiceNumber || '')}" placeholder="Invoice number" /></label>
            <label class="field-stack"><div class="label">Seal Number</div><input name="sealNumber" value="${esc(values.sealNumber || '')}" placeholder="Optional seal no" /></label>
          </div>
          <div class="two-col">
            <label class="field-stack"><div class="label">TLC</div><input name="tlcText" value="${esc(values.tlcText || '')}" placeholder="TLC" /></label>
            <label class="field-stack"><div class="label">PSPI</div><input name="pspiText" value="${esc(values.pspiText || '')}" placeholder="PSPI" /></label>
          </div>
          <div class="two-col">
            <label class="field-stack"><div class="label">Formatted Data</div><input name="formattedDataText" value="${esc(values.formattedDataText || '')}" placeholder="Formatted data" /></label>
            <label class="field-stack"><div class="label">LOTS</div><textarea name="lotsText" placeholder="Lot product information">${esc(values.lotsText || '')}</textarea></label>
          </div>
          <div class="two-col">
            <label class="field-stack"><div class="label">Documents</div><textarea name="documentsText" placeholder="Documents text / summary">${esc(values.documentsText || '')}</textarea></label>
            <div></div>
          </div>
        </div>
      </details>
    </div>`;
  const missingItems = readinessItems.filter((item) => !item.ready);
  const readyHtml = '';
  return `
    <div class="new-case-page-shell">
      <div class="new-case-page-header">
        <div class="section-title"><h2>Create New Case</h2></div>
      </div>
      <form method="${step === '1' ? 'GET' : 'POST'}" action="${step === '1' ? '/' : '/board/new-case/create'}" class="new-case-page-form">
        <input type="hidden" name="section" value="operations" />
        <input type="hidden" name="panel" value="new-case" />
        ${step === '1' ? '<input type="hidden" name="newCaseStep" value="2" />' : ''}
        <div class="new-case-page-layout ${step === '2' ? 'step-two-single-column' : ''}">
          <div class="new-case-page-main">
            <div class="case-form-shell case-form-shell-core"><div class="case-intake-grid ${step === '1' ? 'case-intake-grid-step-1' : ''}">${baseFields}</div></div>
            ${detailFields}
          </div>
          ${step === '2' ? '' : `<aside class="new-case-page-rail">${readyHtml}</aside>`}
        </div>
        <div class="new-case-actionbar">
          <div class="new-case-actionbar-actions">${step === '2' ? `<a class="nav-item" href="/?section=operations&panel=new-case&newCaseStep=1&clientId=${encodeURIComponent(values.clientId || '')}&bookingNumber=${encodeURIComponent(values.bookingNumber || '')}&referenceNo=${encodeURIComponent(values.referenceNo || '')}&partnerId=${encodeURIComponent(values.partnerId || '')}&locationId=${encodeURIComponent(values.locationId || '')}&supplierName=${encodeURIComponent(values.supplierName || '')}">Back</a><button type="submit">Create case now</button>` : `<a class="nav-item" href="/?section=operations">Cancel</a><button type="submit">Continue to review</button>`}</div>
        </div>
      </form>
    </div>`;
}

function renderPaymentRequestDetailPage(detailEnvelope, flash = null) {
  const detail = detailEnvelope.data;
  return renderLightDetailPage({
    title: `${detail.requestNo} · Payment Request`,
    maxWidth: '1440px',
    flash,
    body: buildPaymentRequestDetailBody(detail),
  });
}

function renderBookingDetailPage(detailEnvelope, flash = null, options = {}) {
  const detail = detailEnvelope.data;
  return renderLightDetailPage({
    title: `${detail.bookingNumber || detail.id} · Case Detail`,
    maxWidth: '1480px',
    flash,
    body: buildBookingDetailBody(detail, options, flash),
  });
}

function renderClientDetailPage(detailEnvelope, flash = null, options = {}) {
  const detail = detailEnvelope.data;
  return renderLightDetailPage({
    title: `${detail.name || detail.id} · Client CRM`,
    maxWidth: '1480px',
    flash,
    body: buildClientDetailBody(detail, options, flash),
  });
}

function renderInspectorDetailPage(detailEnvelope, flash = null, options = {}) {
  const detail = detailEnvelope.data;
  return renderLightDetailPage({
    title: `${detail.fullName || detail.id} · Inspector`,
    maxWidth: '1480px',
    flash,
    backHref: '/inspectors',
    backLabel: 'Back to inspectors',
    body: buildInspectorDetailBody(detail, options, flash),
  });
}

function renderUserDetailPage(detailEnvelope, flash = null, options = {}) {
  const detail = detailEnvelope.data || detailEnvelope;
  return renderLightDetailPage({
    title: `${detail.fullName || detail.email || detail.id} · User`,
    maxWidth: '1480px',
    flash,
    backHref: '/',
    backLabel: 'Back to board',
    body: buildUserDetailBody(detail, options, flash),
  });
}

function renderUserEditPage(detailEnvelope, flash = null) {
  const detail = detailEnvelope.data || detailEnvelope;
  return renderLightDetailPage({
    title: `Edit ${detail.fullName || detail.email || detail.id} · User`,
    maxWidth: '1120px',
    flash,
    backHref: `/?section=operations&page=users&userId=${encodeURIComponent(detail.id)}`,
    backLabel: 'Back to user profile',
    body: buildUserEditBody(detail, flash),
  });
}

function renderSecurityReportPage(reportEnvelope, flash = null) {
  return renderLightDetailPage({
    title: 'Permission Security Report',
    maxWidth: '1480px',
    flash,
    backHref: '/',
    backLabel: 'Back to board',
    body: buildSecurityReportBody(reportEnvelope),
  });
}

function renderPermissionAdminPage(dataEnvelope, flash = null) {
  return renderLightDetailPage({
    title: 'Permissions Admin',
    maxWidth: '1520px',
    flash,
    backHref: '/',
    backLabel: 'Back to board',
    body: buildPermissionAdminBody(dataEnvelope),
  });
}

function renderAlertDetailPage(detailEnvelope, flash = null) {
  const detail = detailEnvelope.data;
  return renderLightDetailPage({
    title: `${detail.title || detail.id} · Alert`,
    maxWidth: '1320px',
    flash,
    body: buildAlertDetailBody(detail),
  });
}

function renderErrorPage(message, status = 500) {
  return `<!doctype html><html><head><meta charset="utf-8" /><title>Error</title><style>body{font-family:Inter,Arial,sans-serif;background:#0b1020;color:#e8edf7;padding:24px}a{color:#8cc8ff}</style></head><body><p><a href="/">← Back</a></p><pre>${esc(message)}</pre><p>Status: ${esc(status)}</p></body></html>`;
}

module.exports = {
  renderHomePage,
  renderNewCasePage,
  renderPaymentRequestDetailPage,
  renderBookingDetailPage,
  renderClientDetailPage,
  renderInspectorDetailPage,
  renderUserDetailPage,
  renderUserEditPage,
  renderSecurityReportPage,
  renderPermissionAdminPage,
  renderAlertDetailPage,
  renderErrorPage,
  renderAddColumnDrawer,
  renderManageColumnsDrawer,
};
