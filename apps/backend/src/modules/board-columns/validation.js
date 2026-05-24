const RESERVED_KEYS = new Set([
  'record_id',
  'client_id',
  'request_no',
  'request_type',
  'booking_no',
  'reference_no',
  'stage',
  'substatus',
  'current_owner_id',
  'lead_inspector_id',
  'ra_pt_owner_id',
  'priority',
  'is_blocked',
  'blocked_reason',
  'created_at',
  'inspection_date',
  'last_check_in_at',
  'due_at',
  'updated_at',
  'cost_status',
  'approval_status',
  'payment_status',
  'evidence_status',
  'open_alert_count',
  'missing_items_count',
  'booking_job_id',
  'payment_request_id',
  'alert_ids',
]);

const ALLOWED_TYPES = new Set(['TEXT', 'LONG_TEXT', 'SINGLE_SELECT', 'DATE', 'FILES', 'PERSON']);
const ALLOWED_SCOPES = new Set(['GLOBAL', 'CLIENT', 'REQUEST_TYPE', 'CLIENT_AND_REQUEST_TYPE']);
const ALLOWED_PERSON_SOURCES = new Set(['USERS', 'INSPECTORS', 'USERS_AND_INSPECTORS']);
const ALLOWED_FILE_FAMILIES = new Set(['ANY', 'IMAGES', 'DOCUMENTS']);

function slugifyKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

function pushError(errors, field, message) {
  if (!errors[field]) errors[field] = [];
  errors[field].push(message);
}

function validateCreateBoardColumnInput(input) {
  const errors = {};
  const warnings = [];

  const name = String(input.name || '').trim();
  const description = input.description ? String(input.description).trim() : null;
  const type = String(input.type || '').trim().toUpperCase();
  const scope = String(input.scope || 'GLOBAL').trim().toUpperCase();
  const key = slugifyKey(input.key || name);
  const appliesTo = input.appliesTo || {};
  const behavior = input.behavior || {};
  const settings = input.settings || {};
  const clientIds = Array.isArray(appliesTo.clientIds) ? appliesTo.clientIds.filter(Boolean) : [];
  const requestTypes = Array.isArray(appliesTo.requestTypes) ? appliesTo.requestTypes.filter(Boolean) : [];

  if (!name) pushError(errors, 'name', 'Column name is required.');
  if (!type || !ALLOWED_TYPES.has(type)) pushError(errors, 'type', 'Column type is invalid or unsupported in v1.');
  if (!scope || !ALLOWED_SCOPES.has(scope)) pushError(errors, 'scope', 'Column scope is invalid.');
  if (!key) pushError(errors, 'key', 'Column key could not be generated.');
  if (RESERVED_KEYS.has(key)) pushError(errors, 'key', 'This key conflicts with a reserved core column.');

  if (scope === 'CLIENT' && clientIds.length === 0) pushError(errors, 'appliesTo.clientIds', 'Select at least one client for client-scoped columns.');
  if (scope === 'REQUEST_TYPE' && requestTypes.length === 0) pushError(errors, 'appliesTo.requestTypes', 'Select at least one request type for request-type scoped columns.');
  if (scope === 'CLIENT_AND_REQUEST_TYPE') {
    if (clientIds.length === 0) pushError(errors, 'appliesTo.clientIds', 'Select at least one client.');
    if (requestTypes.length === 0) pushError(errors, 'appliesTo.requestTypes', 'Select at least one request type.');
  }

  let options = null;
  if (type === 'SINGLE_SELECT') {
    options = Array.isArray(settings.options)
      ? settings.options.map((item) => String(item || '').trim()).filter(Boolean)
      : [];
    if (options.length === 0) pushError(errors, 'settings.options', 'Single select columns need at least one option.');
  }

  if (type === 'PERSON') {
    const personSource = String(settings.personSource || 'USERS').trim().toUpperCase();
    if (!ALLOWED_PERSON_SOURCES.has(personSource)) pushError(errors, 'settings.personSource', 'Person source is invalid.');
  }

  if (type === 'FILES') {
    const allowedMimeFamily = String(settings.allowedMimeFamily || 'ANY').trim().toUpperCase();
    if (!ALLOWED_FILE_FAMILIES.has(allowedMimeFamily)) pushError(errors, 'settings.allowedMimeFamily', 'Allowed file family is invalid.');
  }

  if (/status/i.test(name) && !RESERVED_KEYS.has(key)) warnings.push('This column name looks similar to an existing system status field.');
  if (type === 'FILES' && /(payment proof|invoice|final report|inspection evidence)/i.test(name)) warnings.push('This files column may overlap with workflow-critical structured attachments.');
  if (type === 'PERSON' && /(owner|assignee|inspector)/i.test(name) && !RESERVED_KEYS.has(key)) warnings.push('This person field may overlap with an existing owner or assignee field.');

  if (Object.keys(errors).length) {
    const error = new Error('BOARD_COLUMN_VALIDATION_FAILED');
    error.code = 'BOARD_COLUMN_VALIDATION_FAILED';
    error.statusCode = 400;
    error.details = { errors, warnings };
    throw error;
  }

  return {
    name,
    description,
    key,
    type,
    scope,
    appliesTo: {
      clientIds,
      requestTypes,
    },
    behavior: {
      required: Boolean(behavior.required),
      readonly: Boolean(behavior.readonly),
      defaultVisibility: behavior.defaultVisibility !== false,
      sortable: behavior.sortable !== false,
      filterable: behavior.filterable !== false,
      hiddenByDefault: Boolean(behavior.hiddenByDefault),
    },
    settings: {
      ...settings,
      ...(options ? { options } : {}),
    },
    warnings,
  };
}

module.exports = {
  validateCreateBoardColumnInput,
  slugifyKey,
  RESERVED_KEYS,
};
