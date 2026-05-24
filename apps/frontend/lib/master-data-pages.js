const { esc } = require('./utils');
const { renderLightDetailPage } = require('./detail-page-ui');

function renderManagementHeroShell({
  pillLabel,
  title,
  subtitle,
  countLabel,
  countValue,
  countMeta,
  stats = [],
}) {
  return `<section class="section management-top-strip"><div class="management-hero-shell"><div class="management-hero-copy"><div class="management-hero-kicker-row"><div class="management-hero-pills"><span class="board-strip-pill active">${esc(pillLabel)}</span><span class="board-strip-pill">Directory</span></div><div class="management-mini-note">${esc(countLabel)}</div></div><div class="management-hero-title-row"><div class="management-hero-heading"><h1 class="management-hero-title">${esc(title)}</h1><div class="management-hero-sub">${esc(subtitle)}</div></div><div class="management-hero-summary"><span>${esc(countLabel)}</span><strong>${esc(countValue)}</strong><small>${esc(countMeta)}</small></div></div>${stats.length ? `<div class="management-hero-meta-strip">${stats.map((stat) => `<div class="management-hero-meta-card"><span>${esc(stat.label)}</span><strong>${esc(stat.value)}</strong><small>${esc(stat.meta)}</small></div>`).join('')}</div>` : ''}</div></div></section>`;
}

function renderManagementTableShell({ dotColor = '#2563eb', title, subtitle, columns, rows, emptyColspan, emptyText, tableClass = '' }) {
  return `<div class="card section table-card management-table-card management-table-users board-group management-table-priority ${esc(tableClass)}"><div class="board-head management-table-head"><div class="board-title"><span class="board-dot" style="background:${esc(dotColor)}"></span>${esc(title)}</div><div class="management-secondary-text">${esc(subtitle)}</div></div><div class="table-wrap"><table><thead><tr>${columns.map((column) => `<th>${esc(column)}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${esc(emptyColspan)}" class="muted">${esc(emptyText)}</td></tr>`}</tbody></table></div></div>`;
}

function buildClientsManagementBody({ items = [], returnTo = '/?section=operations&page=clients' }) {
  const activeCount = items.filter((item) => String(item.status || '').toUpperCase() === 'ACTIVE').length;
  const countryCount = new Set(items.map((item) => String(item.country || '').trim()).filter(Boolean)).size;
  const contactCoverageCount = items.filter((item) => item.contactName || item.contactEmail).length;
  const rows = items.map((item) => `<tr class="management-user-row"><td><div class="management-user-cell"><div class="management-user-identity"><div class="management-row-topline management-row-topline-tight"><a class="management-primary-link" href="/clients/${esc(item.id)}">${esc(item.name || item.id)}</a></div><div class="management-user-micro">${item.code ? `<span>${esc(item.code)}</span>` : ''}${item.country ? `<span>${esc(item.country)}</span>` : ''}</div></div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.code || '—')}</div><div class="management-cell-caption">Client code / internal reference</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.country || '—')}</div><div class="management-cell-caption">Primary operating country</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.contactName || '—')}</div><div class="management-cell-caption">Main client contact</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.contactEmail || '—')}</div><div class="management-cell-caption">Email used for coordination</div></div></td><td><div class="management-status-stack"><div class="management-cell-strong">${esc(item.status || '—')}</div><div class="management-cell-caption">${String(item.status || '').toUpperCase() === 'ACTIVE' ? 'Usable for intake and case work' : 'Needs review before operational use'}</div></div></td><td><div class="management-action-cell"><a class="ghost-link" href="/clients/${esc(item.id)}">Open</a><a class="ghost-link" href="${esc(returnTo)}">List</a></div></td></tr>`).join('');

  return `${renderManagementHeroShell({
    pillLabel: 'Clients',
    title: 'Clients',
    subtitle: 'Client directory for intake, CRM context, and cleaner case setup — matched to the same quieter management shell as Users.',
    countLabel: `${items.length} records`,
    countValue: items.length,
    countMeta: `${activeCount} active · ${contactCoverageCount} with contact info`,
    stats: [
      { label: 'Active clients', value: activeCount, meta: 'Available for live case creation' },
      { label: 'Countries', value: countryCount, meta: 'Geographies represented in the list' },
      { label: 'Contact coverage', value: contactCoverageCount, meta: 'Clients with named contact or email' },
    ],
  })}${renderManagementTableShell({
    title: 'Clients directory',
    subtitle: 'Same clean table shell as Users, with lighter hierarchy and direct profile entry.',
    columns: ['Client', 'Code', 'Country', 'Contact', 'Email', 'Status', 'Actions'],
    rows,
    emptyColspan: 7,
    emptyText: 'No clients found.',
  })}`;
}

function buildBoardLikeFilterBar({ q = '', sort = '', returnTo = '' }) {
  return `<div class="card compact rounded-xl board-controls-card board-controls-card-inline"><form method="GET" action="/" class="toolbar toolbar-shell toolbar-shell-inline"><input type="hidden" name="section" value="operations" /><input type="hidden" name="page" value="${esc(returnTo)}" /><input name="q" placeholder="Search table..." value="${esc(q)}" /><select name="sort"><option value="">Default order</option><option value="name-asc" ${sort === 'name-asc' ? 'selected' : ''}>Name A→Z</option><option value="name-desc" ${sort === 'name-desc' ? 'selected' : ''}>Name Z→A</option><option value="country-asc" ${sort === 'country-asc' ? 'selected' : ''}>Country A→Z</option><option value="type-asc" ${sort === 'type-asc' ? 'selected' : ''}>Type A→Z</option></select><button type="submit">Apply</button></form></div>`;
}

function buildContactsManagementBody({ items = [], returnTo = '/?section=operations&page=contacts', q = '', sort = '' }) {
  const ffCount = items.filter((item) => String(item.partnerType || '').toUpperCase() === 'FREIGHT_FORWARDER').length;
  const countryCount = new Set(items.map((item) => item.country).filter(Boolean)).size;
  const rows = items.map((item) => `<tr class="board-row board-row-clickable" data-management-href="/?section=operations&page=contacts&id=${encodeURIComponent(item.id)}"><td class="sticky-col sticky-2"><div class="text-strong-sm">${esc(item.companyName || '—')}</div></td><td>${esc(item.partnerType || '—')}</td><td>${esc(item.client?.name || '—')}</td><td>${esc(item.notes?.match(/Sub-account: ([^|]+)/)?.[1]?.trim() || '—')}</td><td>${esc(item.phone || '—')}</td><td>${esc(item.contactPerson || '—')}</td><td>${esc(item.email || '—')}</td><td>${esc(item.notes?.match(/Additional emails: ([^|]+)/)?.[1]?.trim() || '—')}</td><td>${esc(item.notes?.match(/WeChat: ([^|]+)/)?.[1]?.trim() || '—')}</td><td>${esc(item.country || '—')}</td><td>${esc(item.notes?.match(/Locations ref: ([^|]+)/)?.[1]?.trim() || '—')}</td></tr>`).join('');
  return `<div class="card compact rounded-xl board-controls-card board-controls-card-inline"><div class="board-controls-inline-top"><div class="board-controls-inline-copy"><div class="label">Master data board</div><div class="board-controls-inline-title">Contacts - Asia (Supplier / FF)</div><div class="board-controls-inline-sub">Bảng quản lý contact theo style giống board chính, nhưng cột bám sát file Excel gốc.</div></div><div class="board-controls-inline-meta"><div class="board-hero-stat emphasis"><span>Total</span><strong>${esc(items.length)}</strong></div><div class="board-hero-stat"><span>FF</span><strong>${esc(ffCount)}</strong></div><div class="board-hero-stat"><span>Countries</span><strong>${esc(countryCount)}</strong></div></div></div></div>${buildBoardLikeFilterBar({ q, sort, returnTo: 'contacts' })}<div class="card section table-card board-group management-table-priority management-table-wide"><div class="board-head management-table-head"><div class="board-title"><span class="board-dot" style="background:#2563eb"></span>Contacts board</div><div class="management-secondary-text">Columns mirror the Excel source sheet exactly enough for operations review. Click-ready rows, sticky first column.</div></div><div class="table-wrap"><table><thead><tr><th class="sticky-col sticky-2">Name</th><th>Type</th><th>Main - Account</th><th>Sub - Account</th><th>Phone</th><th>Contact Person</th><th>Main Contact Email</th><th>Additional Emails</th><th>WeChat</th><th>Country</th><th>Locations - Asia (CFS / Factory)</th></tr></thead><tbody>${rows || '<tr><td colspan="11" class="muted">No contact records found.</td></tr>'}</tbody></table></div></div>`;
}

function buildLocationsManagementBody({ items = [], returnTo = '/?section=operations&page=locations', q = '', sort = '' }) {
  const cfsCount = items.filter((item) => String(item.locationType || '').toUpperCase() === 'CFS').length;
  const countryCount = new Set(items.map((item) => item.country).filter(Boolean)).size;
  const rows = items.map((item) => `<tr class="board-row board-row-clickable" data-management-href="/?section=operations&page=locations&id=${encodeURIComponent(item.id)}"><td class="sticky-col sticky-2"><div class="text-strong-sm">${esc(item.locationName || '—')}</div></td><td>${esc(item.locationType || '—')}</td><td>${esc(item.partner?.companyName || item.notes?.match(/Partner hint: ([^|]+)/)?.[1]?.trim() || '—')}</td><td>${esc(item.client?.name || '—')}</td><td>${esc(item.notes?.match(/Sub-account: ([^|]+)/)?.[1]?.trim() || '—')}</td><td>${esc(item.personInCharge || '—')}</td><td>${esc(item.phone || '—')}</td><td>${esc(item.email || '—')}</td><td>${esc(item.notes?.match(/Additional emails: ([^|]+)/)?.[1]?.trim() || '—')}</td><td>${esc(item.notes?.match(/WeChat: ([^|]+)/)?.[1]?.trim() || '—')}</td><td>${esc(item.country || '—')}</td><td>${esc(item.city || '—')}</td><td>${esc(item.address || '—')}</td><td>${esc(item.notes?.match(/Local address: ([^|]+)/)?.[1]?.trim() || '—')}</td><td>${esc(item.code || '—')}</td></tr>`).join('');
  return `<div class="card compact rounded-xl board-controls-card board-controls-card-inline"><div class="board-controls-inline-top"><div class="board-controls-inline-copy"><div class="label">Master data board</div><div class="board-controls-inline-title">Locations - Asia (Factory / CFS)</div><div class="board-controls-inline-sub">Bảng quản lý location theo style giống board chính, nhưng cột bám sát file Excel gốc.</div></div><div class="board-controls-inline-meta"><div class="board-hero-stat emphasis"><span>Total</span><strong>${esc(items.length)}</strong></div><div class="board-hero-stat"><span>CFS</span><strong>${esc(cfsCount)}</strong></div><div class="board-hero-stat"><span>Countries</span><strong>${esc(countryCount)}</strong></div></div></div></div>${buildBoardLikeFilterBar({ q, sort, returnTo: 'locations' })}<div class="card section table-card board-group management-table-priority management-table-wide"><div class="board-head management-table-head"><div class="board-title"><span class="board-dot" style="background:#7c3aed"></span>Locations board</div><div class="management-secondary-text">Columns mirror the Excel source sheet exactly enough for operations review. Click-ready rows, sticky first column.</div></div><div class="table-wrap"><table><thead><tr><th class="sticky-col sticky-2">Name</th><th>Type</th><th>Contacts</th><th>Main - Account</th><th>Sub - Account</th><th>Contact Person</th><th>Phone</th><th>Main Contact Email</th><th>Additional Emails</th><th>WeChat</th><th>Country</th><th>City</th><th>Address</th><th>Address Local Language</th><th>Factory Code</th></tr></thead><tbody>${rows || '<tr><td colspan="15" class="muted">No location records found.</td></tr>'}</tbody></table></div></div>`;
}

function buildInspectorsManagementBody({ items = [], returnTo = '/?section=operations&page=inspectors' }) {
  const activeCount = items.filter((item) => String(item.status || '').toUpperCase() === 'ACTIVE').length;
  const countryCount = new Set(items.map((item) => String(item.country || '').trim()).filter(Boolean)).size;
  const typedCount = items.filter((item) => item.inspectorType).length;
  const rows = items.map((item) => `<tr class="management-user-row"><td><div class="management-user-cell"><div class="management-user-identity"><div class="management-row-topline management-row-topline-tight"><a class="management-primary-link" href="/inspectors/${esc(item.id)}">${esc(item.fullName || item.id)}</a></div><div class="management-user-micro">${item.code ? `<span>${esc(item.code)}</span>` : ''}${item.inspectorType ? `<span>${esc(item.inspectorType)}</span>` : ''}</div></div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.code || '—')}</div><div class="management-cell-caption">Inspector code / reference</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.inspectorType || '—')}</div><div class="management-cell-caption">Mapped service profile</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.country || '—')}</div><div class="management-cell-caption">Primary country</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.city || '—')}</div><div class="management-cell-caption">Local operating city</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.email || '—')}</div><div class="management-cell-caption">Main inspector email</div></div></td><td><div class="management-status-stack"><div class="management-cell-strong">${esc(item.status || '—')}</div><div class="management-cell-caption">${String(item.status || '').toUpperCase() === 'ACTIVE' ? 'Ready for assignment' : 'Hidden from active staffing'}</div></div></td><td><div class="management-action-cell"><a class="ghost-link" href="/inspectors/${esc(item.id)}">Open</a><a class="ghost-link" href="${esc(returnTo)}">List</a></div></td></tr>`).join('');

  return `${renderManagementHeroShell({
    pillLabel: 'Inspectors',
    title: 'Inspectors',
    subtitle: 'Inspector directory for assignment, coverage, and profile review — now aligned to the Users management shell instead of the older strip style.',
    countLabel: `${items.length} records`,
    countValue: items.length,
    countMeta: `${activeCount} active · ${countryCount} countries covered`,
    stats: [
      { label: 'Active inspectors', value: activeCount, meta: 'Available for assignment now' },
      { label: 'Countries', value: countryCount, meta: 'Coverage visible in directory' },
      { label: 'Typed profiles', value: typedCount, meta: 'Rows with inspector type mapped' },
    ],
  })}${renderManagementTableShell({
    title: 'Inspectors directory',
    subtitle: 'Clean management table with the same header/table shell pattern used on Users.',
    columns: ['Inspector', 'Code', 'Type', 'Country', 'City', 'Email', 'Status', 'Actions'],
    rows,
    emptyColspan: 8,
    emptyText: 'No inspectors found.',
  })}`;
}

function buildUsersManagementBody({ items = [], returnTo = '/?section=operations&page=users' }) {
  const activeCount = items.filter((item) => String(item.status || '').toUpperCase() === 'ACTIVE').length;
  const mappedAccessCount = items.filter((item) => item.permissionRole).length;
  const rows = items.map((item) => {
    const displayName = item.fullName || item.email || item.id;
    const phone = item.phone || 'No direct phone';
    const internalRole = item.role || 'Unassigned';
    const permissionRole = item.permissionRole || 'Needs access role';
    const status = item.status || 'Unknown';
    const isActive = String(status).toUpperCase() === 'ACTIVE';
    const hasMappedAccess = Boolean(item.permissionRole);
    return `<tr class="management-user-row"><td><div class="management-user-cell"><div class="management-user-identity"><div class="management-row-topline management-row-topline-tight"><a class="management-primary-link" href="${esc(returnTo)}&userId=${encodeURIComponent(item.id)}">${esc(displayName)}</a></div><div class="management-user-micro"><span>${esc(internalRole)}</span>${item.phone ? `<span>${esc(item.phone)}</span>` : ''}</div></div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.email || '—')}</div><div class="management-cell-caption">Primary login + notifications</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(phone)}</div><div class="management-cell-caption">Direct contact</div></div></td><td><div class="management-user-pill-stack"><span class="management-mini-note">${esc(internalRole)}</span></div></td><td><div class="management-access-cell"><span class="management-access-badge ${hasMappedAccess ? 'is-mapped' : 'is-unmapped'}">${esc(permissionRole)}</span><div class="management-cell-caption">${hasMappedAccess ? 'Mapped to permission model' : 'Needs permission mapping'}</div></div></td><td><div class="management-status-stack"><div class="management-cell-strong">${esc(status)}</div><div class="management-cell-caption">${isActive ? 'Available for assignments' : 'Hidden from active staffing'}</div></div></td></tr>`;
  }).join('');
  return `${renderManagementHeroShell({
    pillLabel: 'Users',
    title: 'Users',
    subtitle: 'Internal directory for people, ownership, and access review — cleaned up to feel like product UI instead of a temporary admin table.',
    countLabel: `${items.length} records`,
    countValue: items.length,
    countMeta: `${activeCount} active · ${mappedAccessCount} with mapped access`,
    stats: [
      { label: 'Active users', value: activeCount, meta: 'Currently usable for assignments' },
      { label: 'Access mapped', value: mappedAccessCount, meta: 'Permission role already assigned' },
      { label: 'Needs review', value: Math.max(items.length - mappedAccessCount, 0), meta: 'Still missing access-role mapping' },
    ],
  })}${renderManagementTableShell({
    title: 'Users directory',
    subtitle: 'Clean shell, quieter hierarchy, and softer status/access presentation.',
    columns: ['User', 'Email', 'Phone', 'Internal role', 'Access role', 'Status'],
    rows,
    emptyColspan: 6,
    emptyText: 'No users found.',
  })}`;
}

function summarizeImportRow(row) {
  const payload = row.normalizedPayloadJson || {};
  const template = payload.template || '';

  if (template === 'BOARD_CASES_V1') {
    const customFields = payload.customFields && typeof payload.customFields === 'object' ? payload.customFields : {};
    const customFieldPairs = Object.entries(customFields).map(([key, value]) => `${key}: ${value}`);
    return [
      payload.clientName ? `Client: ${payload.clientName}` : null,
      payload.bookingNumber ? `Booking: ${payload.bookingNumber}` : null,
      payload.referenceNo ? `Ref: ${payload.referenceNo}` : null,
      payload.poNumber ? `PO: ${payload.poNumber}` : null,
      payload.supplierName ? `Supplier: ${payload.supplierName}` : null,
      payload.inspectionDate ? `Inspection: ${payload.inspectionDate}` : null,
      [payload.country, payload.city].filter(Boolean).join(' / ') || null,
      payload.coordinatorEmail ? `Coordinator: ${payload.coordinatorEmail}` : null,
      payload.ptOwnerEmail ? `PT owner: ${payload.ptOwnerEmail}` : null,
      payload.currentOwnerEmail ? `Current owner: ${payload.currentOwnerEmail}` : null,
      payload.leadInspectorEmail ? `Lead inspector: ${payload.leadInspectorEmail}` : null,
      ...customFieldPairs,
      payload.remarks ? `Remarks: ${payload.remarks}` : null,
    ].filter(Boolean).join(' · ');
  }

  return JSON.stringify(payload || {}).slice(0, 220);
}

function getSelectedBatchCustomColumns(selectedBatch, selectedRows = []) {
  const summaryKeys = Array.isArray(selectedBatch?.summaryJson?.customFieldKeys) ? selectedBatch.summaryJson.customFieldKeys : [];
  const definitionMap = new Map();

  for (const row of selectedRows) {
    const payload = row?.normalizedPayloadJson || {};
    const defs = Array.isArray(payload.customFieldDefinitions) ? payload.customFieldDefinitions : [];
    for (const definition of defs) {
      if (!definition?.fieldKey) continue;
      if (!definitionMap.has(definition.fieldKey)) definitionMap.set(definition.fieldKey, definition);
    }
  }

  return Array.from(new Set([...summaryKeys, ...definitionMap.keys()]))
    .map((fieldKey) => {
      const definition = definitionMap.get(fieldKey);
      return {
        fieldKey,
        label: definition?.label || fieldKey,
        orderIndex: definition?.orderIndex || 0,
      };
    })
    .sort((a, b) => a.orderIndex - b.orderIndex || String(a.label).localeCompare(String(b.label)));
}

function buildImportsManagementBody({ items = [], selectedBatch = null, selectedRows = [], selectedTemplateKey = 'BOARD_CASES_V1', returnTo = '/?section=operations&page=imports', customers = [] }) {
  const targetStageLabel = (stage) => ({
    INTAKE: 'New Requests',
    WAITING_INFO: 'Pending Info',
    INSPECTION_ACTIVE: 'In Progress',
    EVIDENCE_PROCESSING: 'Report in Progress',
    FINAL_REVIEW: 'Inspected',
    COMPLETED: 'Closed',
  }[String(stage || '').toUpperCase()] || 'Not pinned');
  const importedCount = items.filter((item) => String(item.importStatus || '').toUpperCase() === 'IMPORTED').length;
  const readyCount = items.filter((item) => String(item.importStatus || '').toUpperCase() === 'READY_TO_COMMIT').length;
  const previewCount = items.length - importedCount - readyCount;
  const customerOptions = (customers || []).map((item) => `<option value="${esc(item.id)}">${esc(item.name || item.id)}</option>`).join('');
  const selectedBatchCustomColumns = getSelectedBatchCustomColumns(selectedBatch, selectedRows);
  const selectedTemplateMeta = selectedTemplateKey === 'BOARD_CASES_V1'
    ? {
        label: 'BOARD_CASES_V1',
        title: 'Import many cases to the board from Excel',
        sub: 'Preset này dành riêng cho flow board cases. User vào từ board sẽ thấy template này sẵn để chỉ việc paste parsed rows rồi đi tiếp theo preview → validate → confirm import.',
        required: 'Required: client_name, booking_number',
        sampleFile: 'Suggested file label: board-cases-v1.xlsx',
      }
    : {
        label: selectedTemplateKey,
        title: 'Create an import preview batch',
        sub: 'Chọn template phù hợp rồi tạo preview trước khi validate và commit.',
        required: 'Check template guide for required fields.',
        sampleFile: 'Suggested file label: import-batch.xlsx',
      };
  const rows = items.map((item) => `<tr class="management-user-row"><td><div class="management-user-cell"><div class="management-user-identity"><div class="management-row-topline management-row-topline-tight"><span class="management-primary-link">${esc(item.fileName || item.summaryJson?.templateKey || item.id)}</span><span class="management-access-badge ${item.importStatus === 'IMPORTED' ? 'is-mapped' : 'is-unmapped'}">${esc(item.importStatus || '—')}</span></div><div class="management-user-micro"><span>${esc(item.summaryJson?.templateKey || item.sourceType || '—')}</span>${item.summaryJson?.targetStage ? `<span>${esc(targetStageLabel(item.summaryJson.targetStage))}</span>` : ''}</div></div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.totalRows ?? '—')}</div><div class="management-cell-caption">Rows in preview batch</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.successRows ?? '—')}</div><div class="management-cell-caption">Rows currently valid</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.errorRows ?? '—')}</div><div class="management-cell-caption">Rows blocked by issues</div></div></td><td><div class="management-status-stack"><div class="management-cell-strong">${esc(item.importStatus || '—')}</div><div class="management-cell-caption">${esc(item.summaryJson?.targetStage ? `Target lane: ${targetStageLabel(item.summaryJson.targetStage)}` : 'No lane pinned yet')}</div></div></td><td><div class="management-user-contact"><div class="management-cell-strong">${esc(item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—')}</div><div class="management-cell-caption">Batch creation time</div></div></td><td><div class="management-action-cell"><a class="ghost-link" href="${esc(returnTo)}&batchId=${encodeURIComponent(item.id)}">Open</a></div></td></tr>`).join('');
  const selectedRowsHtml = selectedRows.map((row) => {
    const payload = row.normalizedPayloadJson || {};
    const customFields = payload.customFields && typeof payload.customFields === 'object' ? payload.customFields : {};
    const customCells = selectedBatchCustomColumns.map((column) => `<td>${esc(customFields[column.fieldKey] || '—')}</td>`).join('');
    return `<tr><td>${esc(row.rowNumber)}</td><td><span class="chip ${row.validationStatus === 'MATCHED' || row.validationStatus === 'VALID' ? 'success' : row.validationStatus === 'INVALID' ? 'warning' : ''}">${esc(row.validationStatus || '—')}</span></td><td>${esc(row.sourceRecordKey || '—')}</td>${customCells}<td><div class="management-secondary-stack"><span>${esc(summarizeImportRow(row))}</span><span>${esc(row.errorMessage || 'No issues found')}</span></div></td></tr>`;
  }).join('') || `<tr><td colspan="${4 + selectedBatchCustomColumns.length}" class="muted">Select a batch to inspect its rows.</td></tr>`;
  const selectedBatchPanel = selectedBatch ? `<div class="card section"><div class="section-title"><h2>Import batch detail</h2><span class="sub">Flow: Create preview → Validate → Confirm Import.</span></div><div class="info-grid"><div><div class="label">Template</div><div class="value">${esc(selectedBatch.summaryJson?.templateKey || selectedBatch.sourceType || '—')}</div></div><div><div class="label">Rows</div><div class="value">${esc(selectedBatch.totalRows ?? '—')}</div></div><div><div class="label">Status</div><div class="value">${esc(selectedBatch.importStatus || '—')}</div></div><div><div class="label">Target stage</div><div class="value">${esc(targetStageLabel(selectedBatch.summaryJson?.targetStage))}</div></div><div><div class="label">Customer context</div><div class="value">${esc((customers || []).find((item) => item.id === selectedBatch.summaryJson?.customerContextId)?.name || '—')}</div></div><div><div class="label">Created</div><div class="value">${esc(selectedBatch.createdAt ? new Date(selectedBatch.createdAt).toLocaleString('vi-VN') : '—')}</div></div></div>${selectedBatch.summaryJson?.validation ? `<div class="sub">Validation: ${esc(selectedBatch.summaryJson.validation.valid ?? 0)} valid · ${esc(selectedBatch.summaryJson.validation.invalid ?? 0)} invalid · Target stage: ${esc(targetStageLabel(selectedBatch.summaryJson?.targetStage))}</div>` : `<div class="sub">Batch này đang ở bước preview. Khi confirm import, case sẽ vào lane <strong>${esc(targetStageLabel(selectedBatch.summaryJson?.targetStage))}</strong>.</div>`}${selectedBatch.importStatus !== 'IMPORTED' ? `<div class="drawer-foot-actions"><form method="POST" action="/imports/batches/${encodeURIComponent(selectedBatch.id)}/validate"><input type="hidden" name="returnTo" value="${esc(returnTo)}&batchId=${encodeURIComponent(selectedBatch.id)}" /><button type="submit" class="ghost-link">Validate</button></form><form method="POST" action="/imports/batches/${encodeURIComponent(selectedBatch.id)}/commit"><input type="hidden" name="returnTo" value="${esc(returnTo)}&batchId=${encodeURIComponent(selectedBatch.id)}" /><button type="submit">Confirm Import</button></form></div>` : '<div class="chip success">Import completed</div>'}</div><div class="card section table-card management-table-card management-table-users board-group"><div class="board-head management-table-head"><div class="board-title"><span class="board-dot" style="background:#0f766e"></span>Batch rows</div><div class="management-secondary-text">Prepared data and row-level validation in the same table shell.</div></div><div class="table-wrap"><table><thead><tr><th>#</th><th>Status</th><th>Source key</th>${selectedBatchCustomColumns.map((column) => `<th>${esc(column.label)}</th>`).join('')}<th>Prepared data / issue</th></tr></thead><tbody>${selectedRowsHtml}</tbody></table></div></div>` : '';
  return `${renderManagementHeroShell({
    pillLabel: 'Imports',
    title: 'Data Imports',
    subtitle: 'Preview, validate, and commit import batches inside the same polished management shell — no more raw strip/header mismatch next to Users.',
    countLabel: `${items.length} batches`,
    countValue: items.length,
    countMeta: `${readyCount} ready to commit · ${importedCount} imported`,
    stats: [
      { label: 'Preview batches', value: previewCount, meta: 'Created but not ready yet' },
      { label: 'Ready to commit', value: readyCount, meta: 'Validation passed or close to done' },
      { label: 'Imported', value: importedCount, meta: 'Already written into the system' },
    ],
  })}<div class="two-col section"><div class="card section"><div class="section-title"><h2>${esc(selectedTemplateMeta.title)}</h2><span class="sub">${esc(selectedTemplateMeta.sub)}</span></div><div class="callout">${esc(selectedTemplateMeta.required)} · ${esc(selectedTemplateMeta.sampleFile)}</div><form method="POST" action="/imports/template/create" class="stack-form"><input type="hidden" name="returnTo" value="${esc(returnTo)}" /><label class="field-stack"><div class="label">Template</div><select name="templateKey"><option value="BOARD_CASES_V1" ${selectedTemplateKey === 'BOARD_CASES_V1' ? 'selected' : ''}>BOARD_CASES_V1 · Board cases import</option><option value="CLIENT_LIST" ${selectedTemplateKey === 'CLIENT_LIST' ? 'selected' : ''}>CLIENT_LIST</option><option value="HEADCOUNT_OFFICE_STAFF" ${selectedTemplateKey === 'HEADCOUNT_OFFICE_STAFF' ? 'selected' : ''}>HEADCOUNT_OFFICE_STAFF</option><option value="HEADCOUNT_INSPECTOR" ${selectedTemplateKey === 'HEADCOUNT_INSPECTOR' ? 'selected' : ''}>HEADCOUNT_INSPECTOR</option></select></label><label class="field-stack"><div class="label">Customer context</div><select name="customerContextId"><option value="">No customer context</option>${customerOptions}</select></label><label class="field-stack"><div class="label">Target stage</div><input name="targetStage" placeholder="INTAKE / WAITING_INFO / ..." /></label><label class="field-stack"><div class="label">File label</div><input name="fileName" placeholder="board-cases-v1.xlsx" /></label><label class="field-stack"><div class="label">Import rows</div><textarea name="rowsJson" rows="14" placeholder='[{"client_name":"Amazon","booking_number":"BKG-001","inspection_date":"2026-04-12","coordinator_email":"ops@example.com","Ain":"AIN-01","Node vị trí":"HCM-01"}]'></textarea></label><div class="drawer-foot-actions"><button type="submit">Create preview</button></div></form></div><div class="card section"><div class="section-title"><h2>Template guide</h2><span class="sub">Use these templates when preparing import rows.</span></div><div class="hint-grid"><div class="soft card"><div class="label">BOARD_CASES_V1</div><div class="management-secondary-text">Board case intake skeleton · create new cases on the board</div><div class="management-secondary-text">Required: client_name, booking_number</div><div class="management-secondary-text">Optional fields: reference_no, po_number, supplier_name, inspection_date, coordinator_email, current_owner_email, lead_inspector_email</div><div class="management-secondary-text">If customer context is selected, custom columns for that customer can be included directly in the JSON rows.</div><div class="management-secondary-text">Optional import metadata: targetStage so commit lands the case in the intended lane.</div></div><div class="soft card"><div class="label">CLIENT_LIST</div><div class="management-secondary-text">Columns A-H from Client list.xlsx</div></div><div class="soft card"><div class="label">HEADCOUNT_OFFICE_STAFF</div><div class="management-secondary-text">Columns B-K from Office Staffs sheet</div></div><div class="soft card"><div class="label">HEADCOUNT_INSPECTOR</div><div class="management-secondary-text">Columns B-K from Inspectors sheet</div></div></div></div></div>${selectedBatchPanel}${renderManagementTableShell({
    dotColor: '#0f766e',
    title: 'Recent import batches',
    subtitle: `Preset template: ${selectedTemplateMeta.label} · same management table shell as the other directories.`,
    columns: ['Batch', 'Total rows', 'Valid', 'Invalid', 'Status', 'Created', 'Actions'],
    rows,
    emptyColspan: 7,
    emptyText: 'No import batches yet.',
  })}`;
}

function renderClientsManagementPage({ items = [], flash = null }) {
  return renderLightDetailPage({ title: 'Clients management', flash, body: buildClientsManagementBody({ items }), maxWidth: '1480px' });
}

function renderInspectorsManagementPage({ items = [], flash = null }) {
  return renderLightDetailPage({ title: 'Inspectors management', flash, body: buildInspectorsManagementBody({ items }), maxWidth: '1480px' });
}

function renderUsersManagementPage({ items = [], flash = null }) {
  return renderLightDetailPage({ title: 'Users', flash, body: buildUsersManagementBody({ items }), maxWidth: '1480px' });
}

function renderImportsManagementPage({ items = [], flash = null, selectedBatch = null, selectedRows = [], selectedTemplateKey = 'BOARD_CASES_V1', returnTo = '/?section=operations&page=imports', customers = [] }) {
  return renderLightDetailPage({ title: 'Data Imports', flash, body: buildImportsManagementBody({ items, selectedBatch, selectedRows, selectedTemplateKey, returnTo, customers }), maxWidth: '1480px' });
}

function buildContactDetailPanelBody(item) {
  if (!item) return '<div class="muted">Contact not found.</div>';
  const subAccount = item.notes?.match(/Sub-account: ([^|]+)/)?.[1]?.trim() || '—';
  const additionalEmails = item.notes?.match(/Additional emails: ([^|]+)/)?.[1]?.trim() || '';
  const wechat = item.notes?.match(/WeChat: ([^|]+)/)?.[1]?.trim() || '';
  const locationsRef = item.notes?.match(/Locations ref: ([^|]+)/)?.[1]?.trim() || '';
  return `<form method="POST" action="/contacts/update" class="stack-lg"><input type="hidden" name="id" value="${esc(item.id)}" /><input type="hidden" name="returnTo" value="/?section=operations&page=contacts&id=${encodeURIComponent(item.id)}" /><div class="drawer-section"><div class="label">Contact details</div><div class="type-grid"><label class="field-stack"><div class="label">Name</div><input name="companyName" value="${esc(item.companyName || '')}" /></label><label class="field-stack"><div class="label">Type</div><select name="partnerType"><option value="SUPPLIER" ${item.partnerType === 'SUPPLIER' ? 'selected' : ''}>SUPPLIER</option><option value="FREIGHT_FORWARDER" ${item.partnerType === 'FREIGHT_FORWARDER' ? 'selected' : ''}>FREIGHT_FORWARDER</option></select></label><label class="field-stack"><div class="label">Main - Account</div><input value="${esc(item.client?.name || '')}" disabled /></label><label class="field-stack"><div class="label">Sub - Account</div><input value="${esc(subAccount)}" disabled /></label></div><div class="type-grid"><label class="field-stack"><div class="label">Phone</div><input name="phone" value="${esc(item.phone || '')}" /></label><label class="field-stack"><div class="label">Contact Person</div><input name="contactPerson" value="${esc(item.contactPerson || '')}" /></label><label class="field-stack"><div class="label">Main Contact Email</div><input name="email" value="${esc(item.email || '')}" /></label><label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(item.country || '')}" /></label></div><label class="field-stack"><div class="label">Notes</div><textarea name="notes">${esc(item.notes || '')}</textarea></label><div class="field-help">Additional Emails: ${esc(additionalEmails || '—')} · WeChat: ${esc(wechat || '—')} · Locations ref: ${esc(locationsRef || '—')}</div></div><div class="drawer-foot"><div class="muted">Edit contact record</div><div class="drawer-foot-actions"><a class="nav-item" href="/?section=operations&page=contacts">Close</a><button type="submit">Save contact</button></div></div></form>`;
}

function buildLocationDetailPanelBody(item) {
  if (!item) return '<div class="muted">Location not found.</div>';
  const subAccount = item.notes?.match(/Sub-account: ([^|]+)/)?.[1]?.trim() || '—';
  const additionalEmails = item.notes?.match(/Additional emails: ([^|]+)/)?.[1]?.trim() || '';
  const wechat = item.notes?.match(/WeChat: ([^|]+)/)?.[1]?.trim() || '';
  const localAddress = item.notes?.match(/Local address: ([^|]+)/)?.[1]?.trim() || '';
  return `<form method="POST" action="/locations/update" class="stack-lg"><input type="hidden" name="id" value="${esc(item.id)}" /><input type="hidden" name="returnTo" value="/?section=operations&page=locations&id=${encodeURIComponent(item.id)}" /><div class="drawer-section"><div class="label">Location details</div><div class="type-grid"><label class="field-stack"><div class="label">Name</div><input name="locationName" value="${esc(item.locationName || '')}" /></label><label class="field-stack"><div class="label">Type</div><select name="locationType"><option value="FACTORY" ${item.locationType === 'FACTORY' ? 'selected' : ''}>FACTORY</option><option value="FACTORY_WAREHOUSE" ${item.locationType === 'FACTORY_WAREHOUSE' ? 'selected' : ''}>FACTORY_WAREHOUSE</option><option value="CFS" ${item.locationType === 'CFS' ? 'selected' : ''}>CFS</option></select></label><label class="field-stack"><div class="label">Main - Account</div><input value="${esc(item.client?.name || '')}" disabled /></label><label class="field-stack"><div class="label">Sub - Account</div><input value="${esc(subAccount)}" disabled /></label></div><div class="type-grid"><label class="field-stack"><div class="label">Contact Person</div><input name="personInCharge" value="${esc(item.personInCharge || '')}" /></label><label class="field-stack"><div class="label">Phone</div><input name="phone" value="${esc(item.phone || '')}" /></label><label class="field-stack"><div class="label">Main Contact Email</div><input name="email" value="${esc(item.email || '')}" /></label><label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(item.country || '')}" /></label><label class="field-stack"><div class="label">City</div><input name="city" value="${esc(item.city || '')}" /></label><label class="field-stack"><div class="label">Factory Code</div><input name="code" value="${esc(item.code || '')}" /></label></div><label class="field-stack"><div class="label">Address</div><textarea name="address">${esc(item.address || '')}</textarea></label><div class="field-help">Address Local: ${esc(localAddress || '—')} · Additional Emails: ${esc(additionalEmails || '—')} · WeChat: ${esc(wechat || '—')}</div><label class="field-stack"><div class="label">Notes</div><textarea name="notes">${esc(item.notes || '')}</textarea></label></div><div class="drawer-foot"><div class="muted">Edit location record</div><div class="drawer-foot-actions"><a class="nav-item" href="/?section=operations&page=locations">Close</a><button type="submit">Save location</button></div></div></form>`;
}

module.exports = {
  buildClientsManagementBody,
  buildContactsManagementBody,
  buildLocationsManagementBody,
  buildContactDetailPanelBody,
  buildLocationDetailPanelBody,
  buildInspectorsManagementBody,
  buildUsersManagementBody,
  buildImportsManagementBody,
  renderClientsManagementPage,
  renderInspectorsManagementPage,
  renderUsersManagementPage,
  renderImportsManagementPage,
};
