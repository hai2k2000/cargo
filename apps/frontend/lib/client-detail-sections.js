const { esc, formatDate } = require('./utils');
const { renderSoftMetricCards } = require('./detail-page-ui');

function buildClientDetailBody(detail, options = {}, flash = null) {
  const partners = options.partners || [];
  const locations = options.locations || [];
  const bookings = options.bookings || [];
  const flashText = flash?.message ? String(flash.message) : '';
  const activity = options.activity || [];
  const customerFieldDefinitions = options.customerFieldDefinitions || detail.customerFieldDefinitions || [];
  const activePartners = partners.filter((row) => row.status !== 'INACTIVE').length;
  const activeLocations = locations.filter((row) => row.status !== 'INACTIVE').length;
  const contactCoverage = partners.filter((row) => row.contactPerson || row.phone || row.email).length;
  const activeCases = bookings.filter((row) => row.caseStage && !['DONE','CANCELLED','CLOSED'].includes(String(row.caseStage).toUpperCase())).length;
  const groupedActivity = activity.reduce((acc, item) => {
    const key = formatDate(item.createdAt || item.at) || 'Unknown date';
    acc[key] = acc[key] || [];
    acc[key].push(item);
    return acc;
  }, {});
  const activityIcon = (item) => item.entityType === 'CLIENT_PARTNER' ? '🤝' : item.entityType === 'CLIENT_LOCATION' ? '📍' : item.entityType === 'BOOKING_JOB' ? '📦' : '📝';
  const activityTone = (item) => item.action && item.action.includes('CREATED') ? 'success' : item.action && item.action.includes('UPDATED') ? 'stage' : '';
  const returnTo = `/clients/${encodeURIComponent(detail.id)}`;
  const customerFieldCards = customerFieldDefinitions.map((row, index) => {
    const aliases = Array.isArray(row.aliasesJson) ? row.aliasesJson.join(', ') : '';
    const toggleLabel = row.isActive ? 'Archive field' : 'Reactivate field';
    return `
    <details class="detail-form-card section-tight crm-record-card" ${index < 2 ? 'open' : ''}>
      <summary class="crm-record-summary">
        <div>
          <div class="people-name">${esc(row.label || row.fieldKey || 'Custom field')}</div>
          <div class="people-meta">${esc([row.fieldKey, row.dataType, row.isRequired ? 'Required' : 'Optional'].filter(Boolean).join(' · '))}</div>
        </div>
        <div class="chip-row">
          <span class="chip ${row.isActive ? 'success' : 'warning'}">${esc(row.isActive ? 'ACTIVE' : 'INACTIVE')}</span>
          <span class="ghost-link crm-inline-link">Edit</span>
        </div>
      </summary>
      <form method="POST" action="/master-data/client-customer-field/update" class="grid crm-record-form">
        <input type="hidden" name="clientId" value="${esc(detail.id)}" />
        <input type="hidden" name="fieldId" value="${esc(row.id)}" />
        <input type="hidden" name="returnTo" value="${esc(returnTo)}" />
        <div class="two-col"><label class="field-stack"><div class="label">Field key</div><input name="fieldKey" value="${esc(row.fieldKey || '')}" required /></label><label class="field-stack"><div class="label">Label</div><input name="label" value="${esc(row.label || '')}" required /></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">Data type</div><select name="dataType"><option value="TEXT" ${row.dataType === 'TEXT' ? 'selected' : ''}>TEXT</option><option value="NUMBER" ${row.dataType === 'NUMBER' ? 'selected' : ''}>NUMBER</option><option value="DATE" ${row.dataType === 'DATE' ? 'selected' : ''}>DATE</option><option value="BOOLEAN" ${row.dataType === 'BOOLEAN' ? 'selected' : ''}>BOOLEAN</option></select></label><label class="field-stack"><div class="label">Order</div><input name="orderIndex" type="number" value="${esc(String(row.orderIndex ?? 0))}" /></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">Placeholder</div><input name="placeholder" value="${esc(row.placeholder || '')}" /></label><label class="field-stack"><div class="label">Aliases</div><input name="aliases" value="${esc(aliases)}" placeholder="Ain, AIN code" /></label></div>
        <label class="field-stack"><div class="label">Help text</div><input name="helpText" value="${esc(row.helpText || '')}" /></label>
        <div class="chip-row"><label class="checkbox"><input type="checkbox" name="isRequired" ${row.isRequired ? 'checked' : ''} /> Required</label><label class="checkbox"><input type="checkbox" name="isActive" ${row.isActive ? 'checked' : ''} /> Active</label></div>
        <div class="chip-row"><button type="submit">Save customer field</button><button type="submit" formaction="/master-data/client-customer-field/toggle-active">${esc(toggleLabel)}</button></div>
      </form>
    </details>`;
  }).join('');

  const partnerCards = partners.map((row, index) => `
    <details class="detail-form-card section-tight crm-record-card" data-client-crm-item="partners" data-searchable="${esc([row.companyName, row.partnerType, row.contactPerson, row.phone, row.email, row.city, row.status].filter(Boolean).join(' ').toLowerCase())}" ${index < 2 ? 'open' : ''}>
      <summary class="crm-record-summary">
        <div>
          <div class="people-name">${esc(row.companyName || 'Partner')}</div>
          <div class="people-meta">${esc([row.partnerType, row.contactPerson, row.city].filter(Boolean).join(' · ') || 'Partner record')}</div>
        </div>
        <div class="chip-row">
          <span class="chip ${row.status === 'ACTIVE' ? 'success' : 'warning'}">${esc(row.status || '—')}</span>
          <span class="ghost-link crm-inline-link">Edit</span>
        </div>
      </summary>
      <form method="POST" action="/master-data/client-partner/update" class="grid crm-record-form">
        <input type="hidden" name="partnerId" value="${esc(row.id)}" />
        <input type="hidden" name="clientId" value="${esc(detail.id)}" />
        <input type="hidden" name="returnTo" value="${esc(returnTo)}" />
        <div class="two-col"><label class="field-stack"><div class="label">Type</div><select name="partnerType"><option value="SUPPLIER" ${row.partnerType === 'SUPPLIER' ? 'selected' : ''}>SUPPLIER</option><option value="FREIGHT_FORWARDER" ${row.partnerType === 'FREIGHT_FORWARDER' ? 'selected' : ''}>FREIGHT_FORWARDER</option></select></label><label class="field-stack"><div class="label">Company name</div><input name="companyName" value="${esc(row.companyName || '')}" required /></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">Contact person</div><input name="contactPerson" value="${esc(row.contactPerson || '')}" /></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE" ${row.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option><option value="INACTIVE" ${row.status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option></select></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">Phone</div><input name="phone" value="${esc(row.phone || '')}" /></label><label class="field-stack"><div class="label">Email</div><input name="email" value="${esc(row.email || '')}" /></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(row.country || '')}" /></label><label class="field-stack"><div class="label">City</div><input name="city" value="${esc(row.city || '')}" /></label></div>
        <button type="submit">Save partner</button>
      </form>
    </details>`).join('');

  const locationCards = locations.map((row, index) => `
    <details class="detail-form-card section-tight crm-record-card" data-client-crm-item="locations" data-searchable="${esc([row.locationName, row.locationType, row.partner?.companyName, row.personInCharge, row.phone, row.email, row.city, row.status].filter(Boolean).join(' ').toLowerCase())}" ${index < 2 ? 'open' : ''}>
      <summary class="crm-record-summary">
        <div>
          <div class="people-name">${esc(row.locationName || 'Location')}</div>
          <div class="people-meta">${esc([row.locationType, row.partner?.companyName, row.city].filter(Boolean).join(' · ') || 'Location record')}</div>
        </div>
        <div class="chip-row">
          <span class="chip ${row.status === 'ACTIVE' ? 'success' : 'warning'}">${esc(row.status || '—')}</span>
          <span class="ghost-link crm-inline-link">Edit</span>
        </div>
      </summary>
      <form method="POST" action="/master-data/client-location/update" class="grid crm-record-form">
        <input type="hidden" name="locationId" value="${esc(row.id)}" />
        <input type="hidden" name="clientId" value="${esc(detail.id)}" />
        <input type="hidden" name="returnTo" value="${esc(returnTo)}" />
        <div class="two-col"><label class="field-stack"><div class="label">Type</div><select name="locationType"><option value="FACTORY" ${row.locationType === 'FACTORY' ? 'selected' : ''}>FACTORY</option><option value="FACTORY_WAREHOUSE" ${row.locationType === 'FACTORY_WAREHOUSE' ? 'selected' : ''}>FACTORY_WAREHOUSE</option><option value="CFS" ${row.locationType === 'CFS' ? 'selected' : ''}>CFS</option></select></label><label class="field-stack"><div class="label">Location name</div><input name="locationName" value="${esc(row.locationName || '')}" required /></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">Link partner</div><select name="partnerId"><option value="">No linked partner</option>${partners.map((partner) => `<option value="${esc(partner.id)}" ${(row.partnerId === partner.id || row.partner?.id === partner.id) ? 'selected' : ''}>${esc(partner.companyName)}</option>`).join('')}</select></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE" ${row.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option><option value="INACTIVE" ${row.status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option></select></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">PIC</div><input name="personInCharge" value="${esc(row.personInCharge || '')}" /></label><label class="field-stack"><div class="label">Phone</div><input name="phone" value="${esc(row.phone || '')}" /></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">Email</div><input name="email" value="${esc(row.email || '')}" /></label><label class="field-stack"><div class="label">City</div><input name="city" value="${esc(row.city || '')}" /></label></div>
        <button type="submit">Save location</button>
      </form>
    </details>`).join('');

  const relatedCaseRows = bookings.map((row) => `<tr data-client-case-row data-searchable="${esc([row.bookingNumber, row.partner?.companyName, row.supplierName, row.location?.locationName, row.caseStage, row.caseSubstatus].filter(Boolean).join(' ').toLowerCase())}" data-stage="${esc(row.caseStage || '')}" data-substatus="${esc(row.caseSubstatus || '')}"><td><a href="/booking-jobs/${esc(row.id)}">${esc(row.bookingNumber || row.id)}</a></td><td>${esc(row.partner?.companyName || row.supplierName || '—')}</td><td>${esc(row.location?.locationName || '—')}</td><td>${esc(row.caseStage || '—')}</td><td>${esc(row.caseSubstatus || '—')}</td><td>${esc(formatDate(row.inspectionDateLast))}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No related cases yet</td></tr>';

  return `
  <div class="hero section">
    <div class="card soft">
      <div class="label">Client mini CRM</div>
      <h1 class="hero-title">${esc(detail.name || 'Client')}</h1>
      <div class="sub">${esc([detail.code, detail.country, detail.contactName, detail.contactEmail].filter(Boolean).join(' · ') || 'Client overview')}</div>
      <div class="chip-row"><span class="chip stage">${esc(detail.status || '—')}</span>${detail.country ? `<span class="chip">${esc(detail.country)}</span>` : ''}${detail.code ? `<span class="chip">${esc(detail.code)}</span>` : ''}${activeCases ? `<span class="chip">${esc(activeCases)} active case(s)</span>` : ''}</div>
      ${flashText ? `<div class="callout" style="margin-top:14px;">${esc(flashText)}</div>` : ''}
    </div>
    <div class="card soft">
      <div class="section-title"><h2>Client snapshot</h2><span class="sub">Master data + operations usage</span></div>
      ${renderSoftMetricCards([{ label: 'Partners', value: detail._count?.clientPartners ?? partners.length }, { label: 'Locations', value: detail._count?.clientLocations ?? locations.length }, { label: 'Cases', value: detail._count?.bookingJobs ?? bookings.length }])}
      <div class="sub" style="margin-top:12px;">Use this page as the mini CRM surface for contacts, execution locations, and related cases.</div>
    </div>
  </div>

  <div class="three-col section">
    <div class="card soft"><div class="label">Active partners</div><div class="metric">${esc(activePartners)}</div><div class="sub">Supplier / FF records that are still usable.</div></div>
    <div class="card soft"><div class="label">Active locations</div><div class="metric">${esc(activeLocations)}</div><div class="sub">Execution locations currently available to pick.</div></div>
    <div class="card soft"><div class="label">Partner contact coverage</div><div class="metric">${esc(contactCoverage)}/${esc(partners.length)}</div><div class="sub">Partner records that already have a reachable contact.</div></div>
  </div>

  <div class="two-col section">
    <div class="card">
      <div class="section-title"><h2>Client overview</h2><a class="ghost-link" href="/?section=operations&clientId=${encodeURIComponent(detail.id)}">Open client board</a></div>
      <div class="info-grid">
        <div><div class="label">Code</div><div class="value">${esc(detail.code || '—')}</div></div>
        <div><div class="label">Country</div><div class="value">${esc(detail.country || '—')}</div></div>
        <div><div class="label">Main contact</div><div class="value">${esc(detail.contactName || '—')}</div></div>
        <div><div class="label">Email</div><div class="value">${esc(detail.contactEmail || '—')}</div></div>
        <div><div class="label">Phone</div><div class="value">${esc(detail.contactPhone || '—')}</div></div>
        <div><div class="label">Created</div><div class="value">${esc(formatDate(detail.createdAt))}</div></div>
      </div>
      <details class="crm-add-more section-tight"><summary>Edit client info</summary><form method="POST" action="/master-data/client/update" class="grid crm-record-form"><input type="hidden" name="clientId" value="${esc(detail.id)}" /><input type="hidden" name="returnTo" value="${esc(returnTo)}" /><div class="two-col"><label class="field-stack"><div class="label">Code</div><input name="code" value="${esc(detail.code || '')}" /></label><label class="field-stack"><div class="label">Name</div><input name="name" value="${esc(detail.name || '')}" required /></label></div><div class="two-col"><label class="field-stack"><div class="label">Country</div><input name="country" value="${esc(detail.country || '')}" /></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE" ${detail.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option><option value="INACTIVE" ${detail.status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option></select></label></div><div class="two-col"><label class="field-stack"><div class="label">Contact name</div><input name="contactName" value="${esc(detail.contactName || '')}" /></label><label class="field-stack"><div class="label">Contact email</div><input name="contactEmail" value="${esc(detail.contactEmail || '')}" /></label></div><div class="two-col"><label class="field-stack"><div class="label">Contact phone</div><input name="contactPhone" value="${esc(detail.contactPhone || '')}" /></label><div></div></div><button type="submit">Save client</button></form></details>
    </div>
    <div class="card">
      <div class="section-title"><h2>Quick actions</h2><span class="sub">Operational shortcuts</span></div>
      <div class="chip-row"><a class="ghost-link" href="/?section=operations&panel=new-case&clientId=${encodeURIComponent(detail.id)}">New case for this client</a><a class="ghost-link" href="/?section=operations&panel=clients-admin">Open admin</a></div>
      <div class="callout" style="margin-top:16px;"><strong>Recommended use:</strong> keep this page as the client source of truth, then link cases to clean partner + location records instead of free-text supplier fields.</div>
    </div>
  </div>

  <div class="crm-section-grid section">
    <section class="card crm-section-card">
      <div class="section-title"><h2>Supplier / FF contacts</h2><span class="sub">${esc(partners.length)} record(s)</span></div>
      <form method="POST" action="/master-data/client-partner/create" class="grid crm-create-form">
        <input type="hidden" name="clientId" value="${esc(detail.id)}" />
        <input type="hidden" name="returnTo" value="${esc(returnTo)}" />
        <div class="two-col"><label class="field-stack"><div class="label">Type</div><select name="partnerType"><option value="SUPPLIER">SUPPLIER</option><option value="FREIGHT_FORWARDER">FREIGHT_FORWARDER</option></select></label><label class="field-stack"><div class="label">Company name</div><input name="companyName" required /></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">Contact person</div><input name="contactPerson" /></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label></div>
        <details class="crm-add-more"><summary>More fields</summary><div class="two-col" style="margin-top:12px;"><label class="field-stack"><div class="label">Phone</div><input name="phone" /></label><label class="field-stack"><div class="label">Email</div><input name="email" /></label></div></details>
        <button type="submit">Add partner</button>
      </form>
      <div class="card section-tight"><label class="field-stack"><div class="label">Search partners</div><input type="search" placeholder="Search company, contact, phone, email" data-client-crm-search="partners" /></label></div>
      <div class="section-grid" data-client-crm-list="partners">${partnerCards || '<div class="card"><div class="muted">No partner records yet.</div></div>'}</div>
    </section>

    <section class="card crm-section-card">
      <div class="section-title"><h2>Locations</h2><span class="sub">${esc(locations.length)} record(s)</span></div>
      <form method="POST" action="/master-data/client-location/create" class="grid crm-create-form">
        <input type="hidden" name="clientId" value="${esc(detail.id)}" />
        <input type="hidden" name="returnTo" value="${esc(returnTo)}" />
        <div class="two-col"><label class="field-stack"><div class="label">Type</div><select name="locationType"><option value="FACTORY">FACTORY</option><option value="FACTORY_WAREHOUSE">FACTORY_WAREHOUSE</option><option value="CFS">CFS</option></select></label><label class="field-stack"><div class="label">Location name</div><input name="locationName" required /></label></div>
        <div class="two-col"><label class="field-stack"><div class="label">Link partner</div><select name="partnerId"><option value="">No linked partner</option>${partners.map((partner) => `<option value="${esc(partner.id)}">${esc(partner.companyName)}</option>`).join('')}</select></label><label class="field-stack"><div class="label">Status</div><select name="status"><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label></div>
        <details class="crm-add-more"><summary>More fields</summary><div class="two-col" style="margin-top:12px;"><label class="field-stack"><div class="label">PIC</div><input name="personInCharge" /></label><label class="field-stack"><div class="label">Phone</div><input name="phone" /></label></div></details>
        <button type="submit">Add location</button>
      </form>
      <div class="card section-tight"><label class="field-stack"><div class="label">Search locations</div><input type="search" placeholder="Search location, PIC, city, linked partner" data-client-crm-search="locations" /></label></div>
      <div class="section-grid" data-client-crm-list="locations">${locationCards || '<div class="card"><div class="muted">No location records yet.</div></div>'}</div>
    </section>
  </div>

  <div class="card section">
    <div class="section-title"><h2>Customer-specific fields</h2><span class="sub">Import-only extra columns for this client</span></div>
    <div class="callout" style="margin-bottom:16px;"><strong>Use case:</strong> define extra import columns like Ain, node location, warehouse code, etc. These stay scoped to this client and land in case custom fields.</div>
    <form method="POST" action="/master-data/client-customer-field/create" class="grid crm-create-form">
      <input type="hidden" name="clientId" value="${esc(detail.id)}" />
      <input type="hidden" name="returnTo" value="${esc(returnTo)}" />
      <div class="two-col"><label class="field-stack"><div class="label">Field key</div><input name="fieldKey" placeholder="ain" required /></label><label class="field-stack"><div class="label">Label</div><input name="label" placeholder="Ain" required /></label></div>
      <div class="two-col"><label class="field-stack"><div class="label">Data type</div><select name="dataType"><option value="TEXT">TEXT</option><option value="NUMBER">NUMBER</option><option value="DATE">DATE</option><option value="BOOLEAN">BOOLEAN</option></select></label><label class="field-stack"><div class="label">Order</div><input name="orderIndex" type="number" value="0" /></label></div>
      <div class="two-col"><label class="field-stack"><div class="label">Placeholder</div><input name="placeholder" placeholder="Optional sample value" /></label><label class="field-stack"><div class="label">Aliases</div><input name="aliases" placeholder="Ain, AIN code, mã AIN" /></label></div>
      <label class="field-stack"><div class="label">Help text</div><input name="helpText" placeholder="Shown to ops when preparing import file" /></label>
      <div class="chip-row"><label class="checkbox"><input type="checkbox" name="isRequired" /> Required</label><label class="checkbox"><input type="checkbox" name="isActive" checked /> Active</label></div>
      <button type="submit">Add customer field</button>
    </form>
    <div class="section-grid" style="margin-top:16px;">${customerFieldCards || '<div class="muted">No customer-specific fields yet.</div>'}</div>
  </div>

  <div class="card section">
    <div class="section-title"><h2>Recent activity</h2><span class="sub">Latest movement across client, contacts, locations, and cases</span></div>
    <div class="section-grid">${activity.length ? Object.entries(groupedActivity).map(([day, items]) => `<div class="crm-activity-group"><div class="label">${esc(day)}</div><div class="section-grid">${items.map((item) => `<div class="detail-form-card section-tight crm-activity-card"><div class="section-title"><h3>${activityIcon(item)} ${esc(item.summary || item.label || item.action || 'Activity')}</h3><span class="chip ${activityTone(item)}">${esc(item.entityType || 'ACTIVITY')}</span></div><div class="people-meta">${esc([item.newDataJson?.companyName, item.newDataJson?.locationName, item.newDataJson?.contactPerson, item.newDataJson?.city, item.newDataJson?.status].filter(Boolean).join(' · ') || item.meta || 'No extra detail')}</div>${item.entityType === 'BOOKING_JOB' && item.entityId ? `<div class="chip-row"><a class="ghost-link" href="/booking-jobs/${esc(item.entityId)}">Open case</a></div>` : ''}</div>`).join('')}</div></div>`).join('') : '<div class="muted">No recent activity yet.</div>'}</div>
  </div>

  <div class="card section table-card">
    <div class="section-title"><h2>Related cases</h2><span class="sub">${esc(bookings.length)} case(s)</span></div>
    <div class="crm-case-filters">
      <input type="search" placeholder="Search booking / supplier / location" data-client-case-search />
      <select data-client-case-stage><option value="">All stages</option>${Array.from(new Set(bookings.map((row) => row.caseStage).filter(Boolean))).map((value) => `<option value="${esc(value)}">${esc(value)}</option>`).join('')}</select>
      <select data-client-case-substatus><option value="">All substatus</option>${Array.from(new Set(bookings.map((row) => row.caseSubstatus).filter(Boolean))).map((value) => `<option value="${esc(value)}">${esc(value)}</option>`).join('')}</select>
    </div>
    <table>
      <thead><tr><th>Booking</th><th>Supplier</th><th>Location</th><th>Stage</th><th>Substatus</th><th>Inspection date</th></tr></thead>
      <tbody data-client-case-table>${relatedCaseRows}</tbody>
    </table>
  </div>`;
}

module.exports = {
  buildClientDetailBody,
};
