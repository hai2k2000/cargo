const ALLOWED_VISIBILITY = new Set(['PERSONAL', 'SHARED', 'SYSTEM']);
const ALLOWED_DENSITY = new Set(['comfortable', 'compact']);

function fail(code, message, details, statusCode = 400) {
  const err = new Error(message || code);
  err.code = code;
  err.statusCode = statusCode;
  err.details = details || null;
  throw err;
}

function validateBoardViewState(state) {
  const errors = {};
  if (!state || typeof state !== 'object') errors.state = ['State must be an object.'];
  if (!Array.isArray(state?.visibleColumns)) errors.visibleColumns = ['visibleColumns must be an array.'];
  if (!Array.isArray(state?.columnOrder)) errors.columnOrder = ['columnOrder must be an array.'];
  if (state?.filters != null && typeof state.filters !== 'object') errors.filters = ['filters must be an object.'];
  if (state?.sort != null && typeof state.sort !== 'object') errors.sort = ['sort must be an object.'];
  if (state?.density && !ALLOWED_DENSITY.has(state.density)) errors.density = ['density must be comfortable or compact.'];
  if (Object.keys(errors).length) fail('BOARD_VIEW_STATE_INVALID', 'Board view state is invalid.', { errors });
  return {
    visibleColumns: Array.isArray(state.visibleColumns) ? state.visibleColumns : [],
    columnOrder: Array.isArray(state.columnOrder) ? state.columnOrder : [],
    filters: state.filters && typeof state.filters === 'object' ? state.filters : {},
    sort: state.sort && typeof state.sort === 'object' ? state.sort : {},
    density: ALLOWED_DENSITY.has(state.density) ? state.density : 'comfortable',
  };
}

function validateCreateBoardViewInput(input) {
  const name = String(input.name || '').trim();
  const visibility = String(input.visibility || 'PERSONAL').toUpperCase();
  const boardType = String(input.boardType || 'OPERATIONS').toUpperCase();
  if (!name) fail('BOARD_VIEW_NAME_REQUIRED', 'View name is required.', { errors: { name: ['View name is required.'] } });
  if (!ALLOWED_VISIBILITY.has(visibility)) fail('BOARD_VIEW_VISIBILITY_INVALID', 'Board view visibility is invalid.', { errors: { visibility: ['Visibility is invalid.'] } });
  return {
    name,
    visibility,
    boardType,
    isDefault: Boolean(input.isDefault),
    state: validateBoardViewState(input.state || {}),
  };
}

function validateUpdateBoardViewInput(input) {
  const normalized = validateCreateBoardViewInput({
    name: input.name || 'Untitled view',
    visibility: input.visibility || 'PERSONAL',
    boardType: input.boardType || 'OPERATIONS',
    isDefault: input.isDefault,
    state: input.state || {},
  });
  return normalized;
}

module.exports = {
  validateBoardViewState,
  validateCreateBoardViewInput,
  validateUpdateBoardViewInput,
};
