const { error } = require('../../lib/http');

const DEFAULT_ORGANIZATION_ID = process.env.DEFAULT_ORGANIZATION_ID || null;
const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID || null;
const PAYMENT_REQUEST_PATCH_BLOCKED_FIELDS = ['totalRequestedAmount'];

function getOrganizationId(req) {
  return req.headers['x-organization-id'] || DEFAULT_ORGANIZATION_ID;
}

function getUserId(req) {
  return req.headers['x-user-id'] || DEFAULT_USER_ID;
}

function requireOrganizationId(req, res) {
  const organizationId = getOrganizationId(req);
  if (!organizationId) {
    error(res, 400, 'ORGANIZATION_CONTEXT_MISSING', 'Missing organization context. Set x-organization-id or DEFAULT_ORGANIZATION_ID.');
    return null;
  }
  return organizationId;
}

function validateCreatePayload(payload) {
  if (!payload.bookingJobId) return 'bookingJobId is required.';
  if (!payload.inspectorId) return 'inspectorId is required.';
  return null;
}

function getBlockedPaymentRequestPatchFields(payload) {
  return PAYMENT_REQUEST_PATCH_BLOCKED_FIELDS.filter((field) => Object.prototype.hasOwnProperty.call(payload, field));
}

module.exports = {
  getOrganizationId,
  getUserId,
  requireOrganizationId,
  validateCreatePayload,
  getBlockedPaymentRequestPatchFields,
};
